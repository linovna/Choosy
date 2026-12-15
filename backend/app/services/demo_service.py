from __future__ import annotations

import re
import secrets
import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, get_password_hash
from app.models.app_user import GUEST_EMAIL_DOMAIN, AppUser
from app.schemas.auth import DemoSample, SampleTrack
from app.services.deezer_service import DeezerService
from app.services.playlist_service import PlaylistService

SAMPLE_SIZE = 5
# "(feat. …)", "[with …]": too long for the landing page.
_CREDITS = re.compile(r"\s*[(\[](feat|ft|with|from)\b.*$", re.IGNORECASE)
DEMO_CACHE_SECONDS = 10 * 60

_demo_cache: dict[tuple[str, int], tuple[float, Any]] = {}


class DemoDeezer(DeezerService):
    """Every guest gets the same playlist: Deezer is asked for it once in a while, not once per guest."""

    def _cached(self, kind: str, playlist_id: int, fetch: Callable[[int], Any]) -> Any:
        hit = _demo_cache.get((kind, playlist_id))
        if hit and time.monotonic() - hit[0] < DEMO_CACHE_SECONDS:
            return hit[1]
        value = fetch(playlist_id)
        _demo_cache[kind, playlist_id] = (time.monotonic(), value)
        return value

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._cached("playlist", deezer_playlist_id, super().get_playlist)

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        return self._cached("tracks", deezer_playlist_id, super().get_playlist_tracks)


class DemoService:
    """Throwaway guest accounts for the public demo: no sign-up, one sample playlist."""

    def create_guest(self, db: Session, *, deezer: DeezerService) -> str:
        settings = get_settings()
        if settings.demo_playlist_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The demo is not enabled")
        ttl = timedelta(hours=settings.demo_account_ttl_hours)
        self._purge_expired(db, ttl=ttl)

        handle = secrets.token_hex(6)
        user = AppUser(
            username=f"guest-{handle}",
            email=f"guest-{handle}@{GUEST_EMAIL_DOMAIN}",
            # Nobody knows this password: the session lives in the token only.
            password_hash=get_password_hash(secrets.token_urlsafe(32)),
            is_active=True,
        )
        db.add(user)
        db.commit()
        user_id = user.user_id

        try:
            PlaylistService().import_from_deezer(
                db,
                user_id=user_id,
                playlist_url_or_id=str(settings.demo_playlist_id),
                overwrite=False,
                deezer=deezer,
            )
        except HTTPException:
            # No sample playlist, no demo: do not leave an empty account behind.
            db.execute(delete(AppUser).where(AppUser.user_id == user_id))
            db.commit()
            raise
        return create_access_token(subject=str(user_id), expires_delta=ttl)

    def sample(self, *, deezer: DeezerService) -> DemoSample:
        """The first songs of the demo playlist, one per artist, without explicit ones."""
        playlist_id = get_settings().demo_playlist_id
        if playlist_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The demo is not enabled")
        title = str(deezer.get_playlist(playlist_id).get("title") or "Playlist")
        by_artist: dict[str, SampleTrack] = {}
        for track in deezer.get_playlist_tracks(playlist_id):
            artist = (track.get("artist") or {}).get("name")
            cover = (track.get("album") or {}).get("cover_big")
            name = _CREDITS.sub("", track.get("title") or "")
            if not artist or not cover or not name or track.get("explicit_lyrics"):
                continue
            by_artist.setdefault(artist, SampleTrack(title=name, artist=artist, cover_url=cover))
        return DemoSample(playlist_title=title, tracks=list(by_artist.values())[:SAMPLE_SIZE])

    @staticmethod
    def _purge_expired(db: Session, *, ttl: timedelta) -> None:
        cutoff = datetime.now(UTC) - ttl
        db.execute(delete(AppUser).where(AppUser.email.like(f"%@{GUEST_EMAIL_DOMAIN}"), AppUser.created_at < cutoff))
        db.commit()
