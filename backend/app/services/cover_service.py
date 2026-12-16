"""Covers that people send. Whatever arrives, only an image made here is stored and served."""

import io
import secrets

from fastapi import HTTPException, status
from PIL import Image, ImageOps
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.playlist import Playlist
from app.models.playlist_cover import PlaylistCover
from app.services.playlist_service import PlaylistService

# Vercel refuses a request above 4.5 MB.
MAX_UPLOAD_BYTES = 4 * 1024 * 1024
# A few kilobytes can hold an image of billions of pixels: the size is read before the pixels.
MAX_PIXELS = 20_000_000
SIDE = 640
COVERS_PATH = "/api/v1/covers"


def make_cover(content: bytes) -> bytes:
    """
    A square WebP of at most 640 pixels, drawn again from the pixels: nothing else of the file is left, neither
    the place where a photo was taken nor a script hidden behind the image.
    """
    try:
        with Image.open(io.BytesIO(content), formats=("JPEG", "PNG", "WEBP")) as image:
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This image is too large")
            image.draft("RGB", (SIDE * 2, SIDE * 2))  # a JPEG is read directly at a smaller size
            image = ImageOps.exif_transpose(image).convert("RGBA")
            side = min(SIDE, *image.size)
            image = ImageOps.fit(image, (side, side), Image.Resampling.LANCZOS)
            square = Image.new("RGB", image.size)
            square.paste(image, mask=image.getchannel("A"))
            result = io.BytesIO()
            square.save(result, "WEBP", quality=82)
            return result.getvalue()
    except HTTPException:
        raise
    except Exception as exc:  # Pillow raises nearly any kind of error on a broken file
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="This file is not a JPEG, PNG or WebP image"
        ) from exc


class CoverService:
    def upload(self, db: Session, *, user_id: int, playlist_id: int, content: bytes) -> Playlist:
        playlist = self._editable(db, user_id=user_id, playlist_id=playlist_id)
        image = make_cover(content)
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
