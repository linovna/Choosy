"""Who ranks like whom."""

from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from sqlalchemy import ColumnElement, and_, func, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import COMPARABLE_FROM, RECORDS, record_of
from app.models.app_user import AppUser
from app.models.friendship import Friendship
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.taste import TastePerson
from app.models.track import Track
from app.schemas.playlists import Kind
from app.schemas.social import FriendActivity, FriendRanking, FriendTaste, Records, SimilarPerson, UserSummary
from app.services.access import open_to, ranked_by_friends
from app.services.compatibility_service import Compatibility, compare
from app.services.friend_service import friends_of, friends_of_friends, linked_to
from app.services.playlist_service import PlaylistService
from app.services.rating_service import TrackRating
from app.services.taste_space_service import TasteSpaceService

# An album or a playlist of Deezer: two rankings of the same one can be compared.
Source = tuple[str, int]
# The same as two columns: the album, or else the playlist of Deezer.
Music = tuple[int | None, int | None]

SUGGESTIONS = 4
# Those whose taste looks the closest are compared, not everyone.
COMPARED = 60
# A few songs in common can only reach it with nearly the same order: the score starts from 50%.
CLOSE = 0.6
# Two tastes without any link agree on half of the pairs: a little under, they really disagree.
DIVIDES_BELOW = 0.45
# With this many people, two vectors can be trusted for people without any music in common. docs/ranking/vectors.md
TRUSTED_ALONE_FROM = 1000


def comparable_ratings(
    db: Session, playlist_ids: Iterable[int], *, at_least: int = COMPARABLE_FROM
) -> dict[int, dict[int, TrackRating]]:
    """Of each playlist, the ratings that mean something, in the order of its page."""
    ratings: dict[int, dict[int, TrackRating]] = defaultdict(dict)
    rows = db.execute(
        select(PlaylistTrack.playlist_id, PlaylistTrack.track_id, PlaylistTrack.elo_rating, PlaylistTrack.doubt)
        .where(
            PlaylistTrack.playlist_id.in_(playlist_ids),
            PlaylistTrack.hidden.is_(None),
            PlaylistTrack.matches_played >= at_least,
        )
        .order_by(*RANKING_ORDER)
    )
    for playlist_id, track_id, rating, doubt in rows:
        ratings[playlist_id][track_id] = TrackRating(rating, doubt)
    return ratings


@dataclass(frozen=True)
class InCommon:
    compatibility: Compatibility
    mine: dict[Source, Playlist]
    theirs: dict[Source, Playlist]


class TasteService:
    def in_common(self, db: Session, *, viewer: AppUser, playlists: Iterable[Playlist]) -> InCommon | None:
        """`playlists`: of the other person, those the viewer may see. A hidden one must not show through the score."""
        theirs = {(p.kind, p.deezer_id): p for p in playlists if p.nb_members == 0}
        mine = {
            (p.kind, p.deezer_id): p
            for p in db.scalars(
                select(Playlist).where(
                    Playlist.user_id == viewer.user_id,
                    or_(
                        Playlist.album_id.in_([i for kind, i in theirs if kind == "album"]),
                        Playlist.deezer_playlist_id.in_([i for kind, i in theirs if kind == "playlist"]),
                    ),
                    ~Playlist.members.any(),
                )
            )
        }
        if not mine:
            return None
        ratings = comparable_ratings(db, [side[source].playlist_id for source in mine for side in (mine, theirs)])
        compatibility = compare(
            (source, ratings[mine[source].playlist_id], ratings[theirs[source].playlist_id]) for source in mine
        )
        return InCommon(compatibility, mine, theirs) if compatibility else None

    def similar(self, db: Session, *, viewer: AppUser) -> list[SimilarPerson]:
        """
        Strangers who put the same songs in nearly the same order, the closest first. Friends of friends are left out:
        they are suggested apart. Only what each shows to everyone counts, or the suggestion would reveal the rest.

        The vectors say whom to compare among everyone, then the compatibility judges. Without vectors, for lack of
        people, those with the most music in common are compared.
        """
        mine = self._mine(db, viewer)
        if not mine:
            return []
        is_stranger = and_(
            AppUser.user_id != viewer.user_id,
            AppUser.user_id.not_in(linked_to(viewer.user_id)),
            AppUser.user_id.not_in(select(friends_of_friends(viewer.user_id).c.person_id)),
            AppUser.is_active,
            AppUser.is_suggested,
            open_to(viewer),
        )
        in_common = and_(
            Playlist.user_id.in_(select(AppUser.user_id).where(is_stranger)),
            Playlist.is_hidden.is_(False),
            Playlist.nb_comparisons > 0,
            ~Playlist.members.any(),
            self._same_music(mine),
        )
        spaces = TasteSpaceService()
        space = spaces.current(db)
        taste = spaces.find(db, space, viewer=viewer) if space else None
        closeness = {} if taste is None else spaces.closest(db, taste, among=is_stranger, limit=COMPARED)
        most_in_common = select(Playlist.user_id).where(in_common).group_by(Playlist.user_id)
        if closeness:
            # Newcomers have no vector until their next visit or the next day: they are still looked for as before.
            most_in_common = most_in_common.where(Playlist.user_id.not_in(select(TastePerson.user_id)))
        nearest = [
            *closeness,
            *db.scalars(most_in_common.order_by(func.count().desc(), Playlist.user_id).limit(COMPARED)),
        ]
        theirs = self._playlists_of(db, and_(in_common, Playlist.user_id.in_(nearest)))
        close = {i: c.score for i, c in self._scores(db, mine, theirs).items() if c.score >= CLOSE}
        best = sorted(close, key=lambda i: (-close[i], i))[:SUGGESTIONS]
        if space and space.nb_people >= TRUSTED_ALONE_FROM:
            # Nothing in common to judge them on, so no figure either: after the others.
            unknown = [i for i, c in closeness.items() if i not in theirs and c > space.close_from]
            best = [*best, *sorted(unknown, key=lambda i: -closeness[i])][:SUGGESTIONS]
        people = {p.user_id: p for p in db.scalars(select(AppUser).where(AppUser.user_id.in_(best)))}
        return [
            SimilarPerson(**UserSummary.model_validate(people[i]).model_dump(), compatibility=close.get(i))
            for i in best
            if i in people
        ]

    def among_friends(self, db: Session, *, viewer: AppUser) -> list[FriendTaste]:
        """Each friend, with the score of their profile: from what the viewer may see there, and nothing else."""
        mine = self._mine(db, viewer)
        theirs = self._playlists_of(db, and_(ranked_by_friends(viewer), self._same_music(mine))) if mine else {}
        scores = self._scores(db, mine, theirs)
        records, best = self._records_of_friends(db, viewer)
        loved = {i: found.loved[0].track_id for i, found in scores.items() if found.loved}
        divides = {
            i: theirs[i][found.rankings[-1].key]
            for i, found in scores.items()
            if found.rankings[-1].score < DIVIDES_BELOW
        }
        songs = dict(db.execute(select(Track.track_id, Track.title).where(Track.track_id.in_(loved.values()))).all())
        titles = {
            p.playlist_id: p.title
            for p in db.scalars(select(Playlist).where(Playlist.playlist_id.in_([*divides.values(), *best.values()])))
        }
        links = db.scalars(
            select(Friendship).where(
                or_(Friendship.user_low_id == viewer.user_id, Friendship.user_high_id == viewer.user_id),
                Friendship.accepted_at.is_not(None),
            )
        )
        found = []
        for link in links:
            friend_id = link.user_high_id if link.user_low_id == viewer.user_id else link.user_low_id
            score = scores.get(friend_id)
            found.append(
                FriendTaste(
                    user_id=friend_id,
                    compatibility=score.score if score else None,
                    friends_since=link.accepted_at,
                    nb_in_common=len(theirs.get(friend_id, ())),
                    records=Records(**records[friend_id]),
                    best_record=titles.get(best.get(friend_id)),
                    both_love=songs.get(loved.get(friend_id)),
                    divides=titles.get(divides.get(friend_id)),
                )
            )
        return found

    @staticmethod
    def _records_of_friends(db: Session, viewer: AppUser) -> tuple[dict[int, Counter[str]], dict[int, int]]:
        """How many of each record every friend shows, and the ranking that earned their best one, the latest first."""
        records: dict[int, Counter[str]] = defaultdict(Counter)
        best: dict[int, tuple[int, int]] = {}
        for user_id, playlist_id, nb_rounds in db.execute(
            select(Playlist.user_id, Playlist.playlist_id, Playlist.nb_rounds).where(
                Playlist.user_id.in_(friends_of(viewer.user_id)),
                Playlist.user.has(open_to(viewer)),
                Playlist.is_hidden.is_(False),
                Playlist.nb_rounds >= RECORDS["gold"],
            )
        ):
            record = record_of(nb_rounds)
            records[user_id][record] += 1
            best[user_id] = max(best.get(user_id, (0, 0)), (RECORDS[record], playlist_id))
        return records, {user_id: playlist_id for user_id, (_, playlist_id) in best.items()}

    def friend_activity(self, db: Session, *, viewer: AppUser) -> list[FriendActivity]:
        """What friends ranked lately among the music of the viewer, with how alike the viewer and the latest
        of them are there."""
        mine = self._mine(db, viewer)
        if not mine:
            return []
        # By their number: with everything at once, the database reads all the rankings from end to end.
        theirs = self._playlists_of(db, and_(ranked_by_friends(viewer), self._same_music(mine)))
        among = Playlist.playlist_id.in_([i for rankings in theirs.values() for i in rankings.values()])
        found = PlaylistService().list_friend_activity(db, viewer=viewer, among=among)
        same = {a.playlist_id: mine[(a.deezer_id, None) if a.kind == "album" else (None, a.deezer_id)] for a in found}
        ratings = comparable_ratings(db, [*same, *same.values()])
        for activity in found:
            ranking = activity.playlist_id
            if score := compare([(ranking, ratings[same[ranking]], ratings[ranking])]):
                activity.compatibility = score.score
        return found

    def friend_rankings(self, db: Session, *, viewer: AppUser, kind: Kind, deezer_id: int) -> list[FriendRanking]:
        """The friends who rank this music, with how alike the viewer and each of them are there."""
        found = PlaylistService().list_friend_rankings(db, viewer=viewer, kind=kind, deezer_id=deezer_id)
        mine = self._mine(db, viewer).get((deezer_id, None) if kind == "album" else (None, deezer_id))
        if not found or mine is None:
            return found
        ratings = comparable_ratings(db, [mine, *(f.playlist_id for f in found)])
        for friend in found:
            if score := compare([(friend.playlist_id, ratings[mine], ratings[friend.playlist_id])]):
                friend.compatibility = score.score
        return found

    @staticmethod
    def _mine(db: Session, viewer: AppUser) -> dict[Music, int]:
        """The rankings the viewer made alone."""
        return {
            (album, deezer): playlist_id
            for playlist_id, album, deezer in db.execute(
                select(Playlist.playlist_id, Playlist.album_id, Playlist.deezer_playlist_id).where(
                    Playlist.user_id == viewer.user_id, Playlist.nb_comparisons > 0, ~Playlist.members.any()
                )
            )
        }

    @staticmethod
    def _same_music(mine: dict[Music, int]) -> ColumnElement[bool]:
        return or_(
            Playlist.album_id.in_([album for album, _ in mine if album is not None]),
            Playlist.deezer_playlist_id.in_([deezer for _, deezer in mine if deezer is not None]),
        )

    @staticmethod
    def _playlists_of(db: Session, condition: ColumnElement[bool]) -> dict[int, dict[Music, int]]:
        """Of each person, their rankings that meet the condition."""
        theirs: dict[int, dict[Music, int]] = defaultdict(dict)
        for user_id, playlist_id, album, deezer in db.execute(
            select(Playlist.user_id, Playlist.playlist_id, Playlist.album_id, Playlist.deezer_playlist_id).where(
                condition
            )
        ):
            theirs[user_id][album, deezer] = playlist_id
        return theirs

    @staticmethod
    def _scores(db: Session, mine: dict[Music, int], theirs: dict[int, dict[Music, int]]) -> dict[int, Compatibility]:
        """With each person, all at once. Those without enough in common are left out."""
        ratings = comparable_ratings(
            db, [*mine.values(), *(i for playlists in theirs.values() for i in playlists.values())]
        )
        scores = {}
        for user_id, playlists in theirs.items():
            if found := compare((s, ratings[mine[s]], ratings[i]) for s, i in playlists.items()):
                scores[user_id] = found
        return scores
