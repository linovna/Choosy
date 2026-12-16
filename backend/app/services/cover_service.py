"""Covers that people send for a playlist, or choose."""

import secrets

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.playlist import Playlist
from app.models.playlist_cover import PlaylistCover
from app.services.image_service import make_square
from app.services.playlist_service import PlaylistService

SIDE = 640
COVERS_PATH = "/api/v1/covers"


class CoverService:
    def upload(self, db: Session, *, user_id: int, playlist_id: int, content: bytes) -> Playlist:
        playlist = self._editable(db, user_id=user_id, playlist_id=playlist_id)
        image = make_square(content, side=SIDE)
        token = secrets.token_urlsafe(24)
        db.execute(delete(PlaylistCover).where(PlaylistCover.playlist_id == playlist_id))
        db.add(PlaylistCover(playlist_id=playlist_id, token=token, content=image))
        playlist.cover_url = f"{COVERS_PATH}/{token}"
        db.commit()
        db.refresh(playlist)
        return playlist

    def choose(self, db: Session, *, user_id: int, playlist_id: int, url: str | None) -> Playlist:
        """An image of Deezer, or None for the one the playlist has there."""
        playlist = self._editable(db, user_id=user_id, playlist_id=playlist_id)
        db.execute(delete(PlaylistCover).where(PlaylistCover.playlist_id == playlist_id))
        playlist.cover_url = url
        db.commit()
        db.refresh(playlist)
        return playlist

    def read(self, db: Session, *, token: str) -> bytes:
        content = db.scalar(select(PlaylistCover.content).where(PlaylistCover.token == token))
        if content is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cover not found")
        return content

    @staticmethod
    def _editable(db: Session, *, user_id: int, playlist_id: int) -> Playlist:
        playlist = PlaylistService().get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        # Locked: two images sent together would both try to be the only one.
        db.refresh(playlist, with_for_update={"of": Playlist})
        if playlist.album_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="An album has the same title and cover for everyone"
            )
        return playlist
