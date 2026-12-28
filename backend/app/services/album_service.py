"""Albums as everyone ranks them: search, and common ratings."""

from __future__ import annotations

import random
from collections.abc import Collection
from datetime import UTC, datetime, timedelta
from itertools import zip_longest

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.names import plain
from app.core.ranking import COMPARABLE_FROM
from app.models.album import Album
from app.models.album_ranking import AlbumRanking as SavedRanking
from app.models.app_user import AppUser
from app.models.featured import Featured
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.albums import AlbumPublic, AlbumRanking, AlbumTrackPublic
from app.schemas.tracks import TrackPublic
from app.services.access import accessible_to, counted_for_everyone, ranked_by_friends
from app.services.activity_service import today
from app.services.common_ranking import CommonTrack, common_ranking_of_rows
from app.services.deezer_service import DeezerService
from app.services.rating_service import TrackRating, count_favourites, tie_groups

MAX_RESULTS = 24
# Up to this many people, the common ranking of an album is computed at each visit: each can see what they change in it.
# Beyond, nobody could, and the last one computed is shown until it is this old.
COMPUTED_FOR_EACH_VISIT = 200
KEPT = timedelta(hours=1)
# Beyond, people drawn by lot stand for everyone: with so many, the ratings are already within a few points.
MOST_PEOPLE = 5000


class AlbumService:
    def search(self, db: Session, *, viewer: AppUser, text: str) -> list[AlbumPublic]:
        """
        The albums with every word in their title or artist, the most ranked first. Without any word, those to discover:
        all but the ones they have.
        Only those that someone ranks in public, or a friend: the others would reveal that a hidden ranking exists.
        """
        friends = self._friends(db, viewer)
        found = [
            or_(Album.plain_title.contains(word, autoescape=True), Album.plain_artist.contains(word, autoescape=True))
            for word in plain(text).split()
        ]
        if not found:
            theirs = select(Playlist.album_id).where(Playlist.user_id == viewer.user_id, Playlist.album_id.is_not(None))
            found = [Album.album_id.not_in(theirs)]
        of_friends = db.scalars(select(Album).where(Album.album_id.in_(friends), *found))
        others = db.scalars(
            select(Album)
            .where(Album.nb_people > 0, Album.album_id.not_in(friends), *found)
            .order_by(Album.nb_people.desc(), Album.plain_title, Album.album_id)
            .limit(MAX_RESULTS)
        )
        best = sorted(
            [*of_friends, *others],
            key=lambda a: (-a.nb_people, -friends.get(a.album_id, 0), a.plain_title, a.album_id),
        )
        return [self._public(a, friends) for a in best[:MAX_RESULTS]]

    def search_deezer(self, db: Session, *, viewer: AppUser, text: str, deezer: DeezerService) -> list[AlbumPublic]:
        db.commit()  # gives the connection back while Deezer answers
        # A single has nothing to rank.
        found = {
            a["id"]: a
            for a in deezer.search_albums(text, limit=MAX_RESULTS)
            if isinstance(a.get("id"), int) and int(a.get("nb_tracks") or 0) >= 2
        }
        known = db.execute(select(Album.album_id, Album.nb_people).where(Album.album_id.in_(found)))
        people = {known_id: nb_people for known_id, nb_people in known}
        friends = self._friends(db, viewer, among=found)
        return [
            AlbumPublic(
                album_id=album_id,
                title=str(a.get("title") or "Untitled"),
                artist=str((a.get("artist") or {}).get("name") or "Unknown artist"),
                picture_med=a.get("cover_medium"),
                picture_big=a.get("cover_big"),
                nb_people=people.get(album_id, 0),
                nb_friends=friends.get(album_id, 0),
            )
            for album_id, a in found.items()
        ]

    def get_ranking(self, db: Session, *, viewer: AppUser, album_id: int) -> AlbumRanking:
        # Someone can still come from their own ranking, or from that of a friend, when it does not count.
        known = select(Playlist.playlist_id).where(
            Playlist.album_id == album_id,
            or_(counted_for_everyone(), accessible_to(viewer.user_id), ranked_by_friends(viewer)),
        )
        album = db.get(Album, album_id)
        # Shown to everyone on Home: that it is here tells nothing of anyone.
        featured = select(Featured.day).where(Featured.album_id == album_id, Featured.day <= today())
        if not album or (db.scalar(known.limit(1)) is None and db.scalar(featured.limit(1)) is None):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nobody has ranked this album yet")

        common = self.common(db, album)
        # The sort keeps the order of the album between equal scores.
        tracks = sorted(album.tracks, key=lambda t: -common[t.track_id].score if t.track_id in common else 1)
        places = {t.track_id: i for i, t in enumerate(album.tracks, start=1)}
        ranked = [common[t.track_id] for t in tracks if t.track_id in common]
        ties = tie_groups([c.track for c in ranked])
        # Not before every track has its score: the missing one may be a favourite.
        nb_favourites = count_favourites([c.track for c in ranked]) if len(ranked) == len(tracks) else 0
        return AlbumRanking(
            **self._public(album, self._friends(db, viewer, among=[album_id])).model_dump(),
            release_date=album.release_date,
            people_needed=get_settings().min_people_for_common_scores,
            nb_favourites=nb_favourites,
            tracks=[
                AlbumTrackPublic(
                    track=TrackPublic.model_validate(t),
                    position=places[t.track_id],
                    score=c.score if c else None,
                    tie_group=tie if c else None,
                )
                for t, c, tie in zip_longest(tracks, ranked, ties)
            ],
        )

    def common(self, db: Session, album: Album) -> dict[int, CommonTrack]:
        """What everyone thinks of its tracks, those that too few people ranked left out."""
        if album.nb_people <= COMPUTED_FOR_EACH_VISIT:
            return self._compute(db, album.album_id)
        saved = db.get(SavedRanking, album.album_id)
        if saved and not _is_old(saved):
            return _read(saved)
        if saved:
            # One visitor computes it again; the others do not wait, and see the former one.
            query = select(SavedRanking).where(SavedRanking.album_id == album.album_id)
            mine = db.scalar(query.with_for_update(skip_locked=True).execution_options(populate_existing=True))
            if not mine or not _is_old(mine):
                return _read(mine or saved)
            saved = mine
        else:
            saved = SavedRanking(album_id=album.album_id)
            db.add(saved)
        common = self._compute(db, album.album_id)
        saved.computed_at = datetime.now(UTC)
        saved.tracks = [[i, c.track.rating, c.track.doubt, c.score] for i, c in common.items()]
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # two first visits at once
        return common

    @staticmethod
    def _compute(db: Session, album_id: int) -> dict[int, CommonTrack]:
        rankings = list(
            db.scalars(
                select(Playlist.playlist_id)
                .where(counted_for_everyone(), Playlist.album_id == album_id)
                .order_by(Playlist.playlist_id)
            )
        )
        if len(rankings) > MOST_PEOPLE:
            # The same lot each time: a rating must not move when nothing happened.
            rankings = random.Random(album_id).sample(rankings, MOST_PEOPLE)
        rows = db.execute(
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.elo_rating,
                PlaylistTrack.doubt,
                Playlist.spread,
            )
            .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
            .where(
                PlaylistTrack.playlist_id.in_(rankings),
                # Someone who has not updated may still rank a track that left the album.
                PlaylistTrack.track_id.in_(select(Track.track_id).where(Track.album_id == album_id)),
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        ).all()
        return common_ranking_of_rows(rows, at_least=get_settings().min_people_for_common_scores)

    @staticmethod
    def _friends(db: Session, viewer: AppUser, *, among: Collection[int] | None = None) -> dict[int, int]:
        """How many friends rank each album; those without any are left out."""
        query = (
            select(Playlist.album_id, func.count())
            .where(Playlist.album_id.is_not(None), ranked_by_friends(viewer))
            .group_by(Playlist.album_id)
        )
        if among is not None:
            query = query.where(Playlist.album_id.in_(among))
        return {album_id: nb_friends for album_id, nb_friends in db.execute(query)}

    @staticmethod
    def _public(album: Album, friends: dict[int, int]) -> AlbumPublic:
        return AlbumPublic(
            album_id=album.album_id,
            title=album.title,
            artist=album.artist,
            picture_med=album.cover_med,
            picture_big=album.cover_big,
            nb_people=album.nb_people,
            nb_friends=friends.get(album.album_id, 0),
        )


def _is_old(saved: SavedRanking) -> bool:
    computed_at = saved.computed_at
    # SQLite, in the tests, forgets the time zone.
    return datetime.now(UTC) - (computed_at if computed_at.tzinfo else computed_at.replace(tzinfo=UTC)) > KEPT


def _read(saved: SavedRanking) -> dict[int, CommonTrack]:
    return {int(i): CommonTrack(TrackRating(rating, doubt), score) for i, rating, doubt, score in saved.tracks}
