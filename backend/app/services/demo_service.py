from __future__ import annotations

import secrets
import threading
import time
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import NO_PASSWORD
from app.models.album import Album
from app.models.app_user import GUEST_EMAIL_DOMAIN, AppUser
from app.models.track import Track
from app.services.auth_service import PHONE_GUEST_TTL, token_of
from app.services.catalog_service import ImportIssues, get_album
from app.services.cleanup_service import CleanupService
from app.services.deezer_service import DeezerService
from app.services.playlist_service import PlaylistService

DEMO_CACHE_SECONDS = 10 * 60
DEMO_RETRY_SECONDS = 30
PARALLEL_REQUESTS = 8

# By kind of request and Deezer id: when it was asked, and the answer or the failure.
_demo_cache: dict[tuple[str, int], tuple[float, Any]] = {}
_demo_failures: dict[tuple[str, int], tuple[float, HTTPException]] = {}
_demo_locks: defaultdict[tuple[str, int], threading.Lock] = defaultdict(threading.Lock)


class DemoDeezer(DeezerService):
    """Every guest gets the same albums and playlists: Deezer is asked for them once in a while, not once per guest."""

    def _cached(self, kind: str, playlist_id: int, fetch: Callable[[int], Any]) -> Any:
        key = kind, playlist_id
        with _demo_locks[key]:  # visitors who arrive together wait for one request
            hit = _demo_cache.get(key)
            if hit and time.monotonic() - hit[0] < DEMO_CACHE_SECONDS:
                return hit[1]
            failure = _demo_failures.get(key)
            if not failure or time.monotonic() - failure[0] >= DEMO_RETRY_SECONDS:
                try:
                    value = fetch(playlist_id)
                except HTTPException as exc:
                    failure = _demo_failures[key] = (time.monotonic(), exc)
                else:
                    _demo_cache[key] = (time.monotonic(), value)
                    return value
        if hit:
            return hit[1]  # an old list is better than no demo; duels renew its previews
        raise HTTPException(status_code=failure[1].status_code, detail=failure[1].detail)

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._cached("playlist", deezer_playlist_id, super().get_playlist)

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        return self._cached("tracks", deezer_playlist_id, super().get_playlist_tracks)

    def get_album_with_tracks(self, album_id: int) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        return self._cached("album", album_id, super().get_album_with_tracks)

    def preload(self, *, album_ids: list[int], playlist_ids: list[int]) -> None:
        """Asks for all of them at the same time, so that the methods above answer at once."""
        with ThreadPoolExecutor(max_workers=PARALLEL_REQUESTS) as pool:
            requests = [pool.submit(self.get_album_with_tracks, i) for i in album_ids]
            requests += [pool.submit(self.get_playlist, i) for i in playlist_ids]
            for request in requests:
                request.result()


# Of a guest who came by a link: the sender and the others still see them meanwhile.
INVITED_GUEST_TTL = timedelta(days=30)


def _guest_ttl() -> timedelta:
    return timedelta(hours=get_settings().demo_account_ttl_hours)


def clean_up(db: Session) -> None:
    """There is no scheduler: each new guest is the occasion."""
    CleanupService().run(db, guest_ttl=_guest_ttl(), invited_ttl=INVITED_GUEST_TTL, phone_ttl=PHONE_GUEST_TTL)


def new_guest(db: Session, *, ttl: timedelta | None = None) -> tuple[AppUser, str]:
    """A throwaway account and its token. The caller commits, with what the guest comes for."""
    handle = secrets.token_hex(6)
    user = AppUser(
        username=f"guest-{handle}",
        email=f"guest-{handle}@{GUEST_EMAIL_DOMAIN}",
        # No password matches this: the session lives in the token only. Hashing one would be slow, on purpose.
        password_hash=NO_PASSWORD,
        is_active=True,
        is_guest=True,
    )
    db.add(user)
    db.flush()
    # Before the commit, after which the account would be read again.
    return user, token_of(user, expires_delta=ttl or _guest_ttl())


def invited_guest(db: Session, *, in_app: bool) -> tuple[AppUser, str]:
    """Who came by a link. In the app, they are kept as long as its other guests: see `create_phone_guest`."""
    user, token = new_guest(db, ttl=PHONE_GUEST_TTL if in_app else INVITED_GUEST_TTL)
    user.last_login_at = datetime.now(UTC) if in_app else None
    return user, token


class DemoService:
    """Throwaway guest accounts for the public demo: no sign-up, a few albums and playlists to rank."""

    def create_phone_guest(self, db: Session) -> str:
        """With nothing to rank: the app asks which albums one knows. `last_login_at`, when they last came, tells
        them from the other guests."""
        clean_up(db)
        user, token = new_guest(db, ttl=PHONE_GUEST_TTL)
        user.last_login_at = datetime.now(UTC)
        db.commit()
        return token

    def create_guest(self, db: Session, *, deezer: DemoDeezer) -> str:
        settings = get_settings()
        if not settings.demo_enabled:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The demo is not enabled")
        clean_up(db)
        # Before the account: without Deezer, nothing is left behind.
        lists = self._lists(db, deezer=deezer)
        user, token = new_guest(db)
        # In reverse: the lists start with the latest import.
        db.add_all(
            PlaylistService.without_tracks(source, user_id=user.user_id, deezer_id=deezer_id)
            for deezer_id, source in reversed(lists)
        )
        db.commit()
        return token

    @staticmethod
    def _lists(db: Session, *, deezer: DemoDeezer) -> list[tuple[int, Album | dict[str, Any]]]:
        """The albums, then the Deezer page of the playlists. Their tracks wait until someone opens them."""
        settings = get_settings()
        album_ids, playlist_ids = settings.demo_album_ids, settings.demo_playlist_ids
        query = (
            select(Album)
            .where(Album.album_id.in_(album_ids))
            # Only to count them and add up their lengths.
            .options(selectinload(Album.tracks).load_only(Track.duration_sec))
        )
        albums = {album.album_id: album for album in db.scalars(query)}
        missing = [i for i in album_ids if i not in albums or not albums[i].tracks]
        if missing or playlist_ids:
            db.commit()  # gives the connection back while Deezer answers
            deezer.preload(album_ids=missing, playlist_ids=playlist_ids)
            for album_id in missing:
                get_album(db, album_id, deezer=deezer, issues=ImportIssues())
            albums = {album.album_id: album for album in db.scalars(query)}
        return [(i, albums[i]) for i in album_ids] + [(i, deezer.get_playlist(i)) for i in playlist_ids]
