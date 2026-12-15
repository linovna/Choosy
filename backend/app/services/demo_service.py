from __future__ import annotations

import secrets
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, get_password_hash
from app.models.app_user import GUEST_EMAIL_DOMAIN, AppUser
from app.services.deezer_service import DeezerService
from app.services.playlist_service import PlaylistService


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

    @staticmethod
    def _purge_expired(db: Session, *, ttl: timedelta) -> None:
        cutoff = datetime.now(UTC) - ttl
        db.execute(delete(AppUser).where(AppUser.email.like(f"%@{GUEST_EMAIL_DOMAIN}"), AppUser.created_at < cutoff))
        db.commit()
