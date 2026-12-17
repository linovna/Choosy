"""Who ranks like whom."""

from collections import defaultdict
from collections.abc import Iterable

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import COMPARABLE_FROM
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.schemas.social import SimilarPerson, UserSummary
from app.services.agreement_service import compare
from app.services.friend_service import friends_of_friends, linked_to
from app.services.playlist_service import open_to

SUGGESTIONS = 4
# Those with the most music in common are compared, not everyone.
COMPARED = 60
# Few songs in common agree by luck: their share is pulled towards 50%, half-way for this many songs.
LUCK = 10
# Once pulled. That takes 80% over 5 songs, 70% over 10, 65% over 20.
CLOSE = 0.6


def comparable_ratings(db: Session, playlist_ids: Iterable[int]) -> dict[int, dict[int, float]]:
    """Of each playlist, the ratings that mean something, in the order of its page."""
    ratings: dict[int, dict[int, float]] = defaultdict(dict)
    rows = db.execute(
        select(PlaylistTrack.playlist_id, PlaylistTrack.track_id, PlaylistTrack.elo_rating)
        .where(
            PlaylistTrack.playlist_id.in_(playlist_ids),
            PlaylistTrack.hidden.is_(None),
            PlaylistTrack.matches_played >= COMPARABLE_FROM,
        )
        .order_by(*RANKING_ORDER)
    )
    for playlist_id, track_id, rating in rows:
        ratings[playlist_id][track_id] = rating
    return ratings


class TasteService:
    def similar(self, db: Session, *, viewer: AppUser) -> list[SimilarPerson]:
        """
        Strangers who put the same songs in nearly the same order, the closest first. Friends of friends are left out:
        they are suggested apart. Only what each shows to everyone counts, or the suggestion would reveal the rest.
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
        strangers = select(AppUser.user_id).where(
            AppUser.user_id != viewer.user_id,
            AppUser.user_id.not_in(linked_to(viewer.user_id)),
            AppUser.user_id.not_in(select(friends_of_friends(viewer.user_id).c.person_id)),
            AppUser.is_active,
            AppUser.is_suggested,
            open_to(viewer),
        )
        in_common = and_(
            Playlist.user_id.in_(strangers),
            Playlist.is_hidden.is_(False),
            Playlist.nb_comparisons > 0,
            ~Playlist.members.any(),
            or_(
                Playlist.album_id.in_([album for album, _ in mine if album is not None]),
                Playlist.deezer_playlist_id.in_([deezer for _, deezer in mine if deezer is not None]),
            ),
        )
        nearest = (
            select(Playlist.user_id)
            .where(in_common)
            .group_by(Playlist.user_id)
            .order_by(func.count().desc(), Playlist.user_id)
            .limit(COMPARED)
        )
        theirs: dict[int, dict[tuple[int | None, int | None], int]] = defaultdict(dict)
        for user_id, playlist_id, album, deezer in db.execute(
            select(Playlist.user_id, Playlist.playlist_id, *source).where(in_common, Playlist.user_id.in_(nearest))
        ):
            theirs[user_id][album, deezer] = playlist_id
        if not theirs:
            return []

        ratings = comparable_ratings(
            db, [*mine.values(), *(i for playlists in theirs.values() for i in playlists.values())]
        )
        close: dict[int, tuple[float, float]] = {}
        for user_id, playlists in theirs.items():
            agreement = compare((ratings[mine[s]], ratings[playlist_id]) for s, playlist_id in playlists.items())
            if agreement is None:
                continue
            known = len(agreement.tracks)
            score = 0.5 + (agreement.share - 0.5) * known / (known + LUCK)
            if score >= CLOSE:
                close[user_id] = score, agreement.share
        best = sorted(close, key=lambda i: (-close[i][0], i))[:SUGGESTIONS]
        # In the order of what is shown.
        best.sort(key=lambda i: -close[i][1])
        people = {p.user_id: p for p in db.scalars(select(AppUser).where(AppUser.user_id.in_(best)))}
        return [
            SimilarPerson(**UserSummary.model_validate(people[i]).model_dump(), agreement=close[i][1])
            for i in best
            if i in people
        ]
