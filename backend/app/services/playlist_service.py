from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.services.deezer_service import DeezerService


class PlaylistService:
    def list_playlists(self, db: Session, *, user_id: int) -> list[Playlist]:
        return list(db.scalars(select(Playlist).where(Playlist.user_id == user_id).order_by(Playlist.playlist_id.desc())))

    def get_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> Playlist:
        playlist = db.scalar(
            select(Playlist)
            .where(Playlist.user_id == user_id, Playlist.playlist_id == playlist_id)
            .options(joinedload(Playlist.playlist_tracks))
        )
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        return playlist

    def update_playlist(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        title: str | None,
        picture_med: str | None,
        picture_big: str | None,
    ) -> Playlist:
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        if title is not None:
            playlist.title = title
        if picture_med is not None:
            playlist.picture_med = picture_med
        if picture_big is not None:
            playlist.picture_big = picture_big

        db.add(playlist)
        db.commit()
        db.refresh(playlist)
        return playlist

    def delete_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> None:
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        db.delete(playlist)
        db.commit()

    def import_from_deezer(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_url_or_id: str,
        overwrite: bool,
        deezer: DeezerService,
    ) -> tuple[str, Playlist]:
        deezer_playlist_id = deezer.parse_playlist_id(playlist_url_or_id)

        existing = db.scalar(
            select(Playlist).where(
                Playlist.user_id == user_id,
                Playlist.deezer_playlist_id == deezer_playlist_id,
            )
        )
        if existing and not overwrite:
            return "exists", existing

        playlist_payload = deezer.get_playlist(deezer_playlist_id)
        tracks_payload = deezer.get_playlist_tracks(deezer_playlist_id)

        title = str(playlist_payload.get("title") or "").strip() or f"Deezer playlist {deezer_playlist_id}"
        description = playlist_payload.get("description")
        picture_med = playlist_payload.get("picture_medium") or playlist_payload.get("picture")
        picture_big = playlist_payload.get("picture_big") or playlist_payload.get("picture_xl")
        duration_sec = int(playlist_payload.get("duration") or 0)
        nb_tracks = int(playlist_payload.get("nb_tracks") or len(tracks_payload) or 0)

        if existing and overwrite:
            db.delete(existing)
            db.commit()
            existing = None

        playlist = Playlist(
            user_id=user_id,
            deezer_playlist_id=deezer_playlist_id,
            title=title,
            description=description if isinstance(description, str) else None,
            nb_tracks=nb_tracks,
            duration_sec=duration_sec,
            picture_med=picture_med if isinstance(picture_med, str) else None,
            picture_big=picture_big if isinstance(picture_big, str) else None,
        )
        db.add(playlist)
        db.commit()
        db.refresh(playlist)

        for t in tracks_payload:
            track_id = t.get("id")
            if not isinstance(track_id, int):
                continue

            artist = t.get("artist") or {}
            album = t.get("album") or {}
            track = Track(
                track_id=track_id,
                title=str(t.get("title") or "").strip() or f"Track {track_id}",
                artist=str(artist.get("name") or "").strip() or "Unknown artist",
                album=str(album.get("title") or "").strip() or "Unknown album",
                duration_sec=int(t.get("duration") or 0),
                preview_url=t.get("preview") if isinstance(t.get("preview"), str) else None,
            )
            existing_track = db.get(Track, track_id)
            if existing_track:
                existing_track.title = track.title
                existing_track.artist = track.artist
                existing_track.album = track.album
                existing_track.duration_sec = track.duration_sec
                existing_track.preview_url = track.preview_url
                db.add(existing_track)
            else:
                db.add(track)

        db.commit()

        track_ids = [
            t.get("id")
            for t in tracks_payload
            if isinstance(t, dict) and isinstance(t.get("id"), int)
        ]
        for track_id in track_ids:
            db.add(PlaylistTrack(playlist_id=playlist.playlist_id, track_id=track_id))
        try:
            db.commit()
        except Exception as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Could not import playlist"
            ) from exc

        db.refresh(playlist)
        return "imported", playlist

    def list_ranked_tracks(self, db: Session, *, user_id: int, playlist_id: int) -> list[PlaylistTrack]:
        self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        rows = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id)
            .options(joinedload(PlaylistTrack.track))
            .order_by(PlaylistTrack.elo_rating.desc(), PlaylistTrack.track_id.asc())
        )
        return list(rows)

