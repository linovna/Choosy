"""Who ranks like whom."""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import COMPARABLE_FROM
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.taste import TastePerson
from app.schemas.social import SimilarPerson, UserSummary
from app.services.compatibility_service import Compatibility, compare
from app.services.friend_service import friends_of_friends, linked_to
from app.services.playlist_service import open_to
from app.services.rating_service import TrackRating
from app.services.taste_space_service import TasteSpaceService

# An album or a playlist of Deezer: two rankings of the same one can be compared.
Source = tuple[str, int]

SUGGESTIONS = 4
# Those whose taste looks the closest are compared, not everyone.
COMPARED = 60
# A few songs in common can only reach it with nearly the same order: the score starts from 50%.
CLOSE = 0.6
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
        source = (Playlist.album_id, Playlist.deezer_playlist_id)
        mine = {
            (album, deezer): playlist_id
            for playlist_id, album, deezer in db.execute(
                select(Playlist.playlist_id, *source).where(
                    Playlist.user_id == viewer.user_id, Playlist.nb_comparisons > 0, ~Playlist.members.any()
                )
            )
        }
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
            or_(
                Playlist.album_id.in_([album for album, _ in mine if album is not None]),
                Playlist.deezer_playlist_id.in_([deezer for _, deezer in mine if deezer is not None]),
            ),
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
        theirs: dict[int, dict[tuple[int | None, int | None], int]] = defaultdict(dict)
        for user_id, playlist_id, album, deezer in db.execute(
            select(Playlist.user_id, Playlist.playlist_id, *source).where(in_common, Playlist.user_id.in_(nearest))
        ):
            theirs[user_id][album, deezer] = playlist_id

        ratings = comparable_ratings(
            db, [*mine.values(), *(i for playlists in theirs.values() for i in playlists.values())]
        )
        close: dict[int, float] = {}
        for user_id, playlists in theirs.items():
            compatibility = compare((s, ratings[mine[s]], ratings[i]) for s, i in playlists.items())
            if compatibility and compatibility.score >= CLOSE:
                close[user_id] = compatibility.score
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
