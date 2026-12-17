"""Albums as everyone ranks them: search, and common ratings."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Collection
from itertools import zip_longest

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.names import plain
from app.core.ranking import COMPARABLE_FROM
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.albums import AlbumPublic, AlbumRanking, AlbumTrackPublic
from app.schemas.tracks import TrackPublic
from app.services.common_ranking import Opinion, common_ranking
from app.services.deezer_service import DeezerService
from app.services.playlist_service import accessible_to, counted_for_everyone, ranked_by_friends
from app.services.rating_service import count_favourites, standout_one_in, tie_groups

MAX_RESULTS = 24


class AlbumService:
    def search(self, db: Session, *, viewer: AppUser, text: str) -> list[AlbumPublic]:
        """
        The albums with every word in their title or artist, the most ranked first; all of them without any word.
        Only those that someone ranks in public, or a friend: the others would reveal that a hidden ranking exists.
        """
        people = self._people(db, counted_for_everyone())
        friends = self._people(db, ranked_by_friends(viewer))
        words = plain(text).split()
        # Compared here: the database does not ignore accents by itself. A few thousand albums take some milliseconds;
        # beyond, the plain text deserves a column of its own.
        labels = db.execute(
            select(Album.album_id, Album.title, Album.artist).where(Album.album_id.in_({*people, *friends}))
        )
        found = [a for a in labels if all(w in plain(f"{a.title} {a.artist}") for w in words)]
        best = sorted(
            found, key=lambda a: (-people.get(a.album_id, 0), -friends.get(a.album_id, 0), plain(a.title), a.album_id)
        )[:MAX_RESULTS]
        albums = {
            a.album_id: a for a in db.scalars(select(Album).where(Album.album_id.in_([a.album_id for a in best])))
        }
        return [self._public(albums[a.album_id], people, friends) for a in best]

    def search_deezer(self, db: Session, *, viewer: AppUser, text: str, deezer: DeezerService) -> list[AlbumPublic]:
        db.commit()  # gives the connection back while Deezer answers
        # A single has nothing to rank.
        found = {
            a["id"]: a
            for a in deezer.search_albums(text, limit=MAX_RESULTS)
            if isinstance(a.get("id"), int) and int(a.get("nb_tracks") or 0) >= 2
        }
        people = self._people(db, counted_for_everyone(), among=found)
        friends = self._people(db, ranked_by_friends(viewer), among=found)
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
        if not album or db.scalar(known.limit(1)) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nobody has ranked this album yet")

        people: dict[int, dict[int, Opinion]] = defaultdict(dict)
        rows = db.execute(
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.elo_rating,
                PlaylistTrack.doubt,
                Playlist.spread,
            )
            .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
            .join(Track, Track.track_id == PlaylistTrack.track_id)
            .where(
                counted_for_everyone(),
                Playlist.album_id == album_id,
                # Someone who has not updated may still rank a track that left the album.
                Track.album_id == album_id,
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        )
        for playlist_id, track_id, rating, doubt, spread in rows:
            people[playlist_id][track_id] = Opinion(rating, doubt, spread)
        people_needed = get_settings().min_people_for_common_scores
        common = common_ranking(people.values(), at_least=people_needed)
        # The sort keeps the order of the album between equal scores.
        tracks = sorted(album.tracks, key=lambda t: -common[t.track_id].score if t.track_id in common else 1)
        ranked = [common[t.track_id] for t in tracks if t.track_id in common]
        ties = tie_groups([c.track for c in ranked])
        # Not before every track has its score: the missing one may be a favourite.
        nb_favourites = count_favourites([c.track for c in ranked]) if len(ranked) == len(tracks) else 0
        return AlbumRanking(
            **self._public(
                album,
                self._people(db, counted_for_everyone(), among=[album_id]),
                self._people(db, ranked_by_friends(viewer), among=[album_id]),
            ).model_dump(),
            release_date=album.release_date,
            people_needed=people_needed,
            nb_favourites=nb_favourites,
            one_in=standout_one_in([c.track.rating for c in ranked], ranked[0].track.doubt)
            if nb_favourites == 1
            else None,
            tracks=[
                AlbumTrackPublic(
                    track=TrackPublic.model_validate(t), score=c.score if c else None, tie_group=tie if c else None
                )
                for t, c, tie in zip_longest(tracks, ranked, ties)
            ],
        )

    @staticmethod
    def _people(db: Session, counted: ColumnElement[bool], *, among: Collection[int] | None = None) -> dict[int, int]:
        """How many of these rankings each album has, one per person; those without any are left out."""
        query = (
            select(Playlist.album_id, func.count())
            .where(Playlist.album_id.is_not(None), counted)
            .group_by(Playlist.album_id)
        )
        if among is not None:
            query = query.where(Playlist.album_id.in_(among))
        return {album_id: nb_people for album_id, nb_people in db.execute(query)}

    @staticmethod
    def _public(album: Album, people: dict[int, int], friends: dict[int, int]) -> AlbumPublic:
        return AlbumPublic(
            album_id=album.album_id,
            title=album.title,
            artist=album.artist,
            picture_med=album.cover_med,
            picture_big=album.cover_big,
            nb_people=people.get(album.album_id, 0),
            nb_friends=friends.get(album.album_id, 0),
        )
