from __future__ import annotations

import re
import secrets
import time
from datetime import UTC, datetime, timedelta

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
SAMPLE_TTL_SECONDS = 60 * 60

# The landing page is public: one Deezer lookup per hour, however many visitors.
_sample_cache: dict[int, tuple[float, DemoSample]] = {}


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
        cached = _sample_cache.get(playlist_id)
        if cached and time.monotonic() - cached[0] < SAMPLE_TTL_SECONDS:
            return cached[1]

        title = str(deezer.get_playlist(playlist_id).get("title") or "Playlist")
        by_artist: dict[str, SampleTrack] = {}
        for track in deezer.get_playlist_tracks(playlist_id):
            artist = (track.get("artist") or {}).get("name")
            cover = (track.get("album") or {}).get("cover_big")
            name = _CREDITS.sub("", track.get("title") or "")
            if not artist or not cover or not name or track.get("explicit_lyrics"):
                continue
            by_artist.setdefault(artist, SampleTrack(title=name, artist=artist, cover_url=cover))
        sample = DemoSample(playlist_title=title, tracks=list(by_artist.values())[:SAMPLE_SIZE])
        _sample_cache[playlist_id] = (time.monotonic(), sample)
        return sample

    @staticmethod
    def _purge_expired(db: Session, *, ttl: timedelta) -> None:
        cutoff = datetime.now(UTC) - ttl
        db.execute(delete(AppUser).where(AppUser.email.like(f"%@{GUEST_EMAIL_DOMAIN}"), AppUser.created_at < cutoff))
        db.commit()
