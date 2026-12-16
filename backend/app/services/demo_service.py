from __future__ import annotations

import re
import secrets
import threading
import time
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import NO_PASSWORD
from app.models.album import Album
from app.models.app_user import GUEST_EMAIL_DOMAIN, AppUser
from app.schemas.auth import DemoSample, SampleTrack
from app.services.auth_service import token_of
from app.services.catalog_service import ImportIssues, get_album
from app.services.deezer_service import DeezerService
from app.services.playlist_service import PlaylistService

SAMPLE_SIZE = 5
# "(feat. …)", "[with …]": too long for the landing page.
_CREDITS = re.compile(r"\s*[(\[](feat|ft|with|from)\b.*$", re.IGNORECASE)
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


class DemoService:
    """Throwaway guest accounts for the public demo: no sign-up, a few albums and playlists to rank."""

    def create_guest(self, db: Session, *, deezer: DemoDeezer) -> str:
        settings = get_settings()
        if not settings.demo_enabled:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The demo is not enabled")
        ttl = timedelta(hours=settings.demo_account_ttl_hours)
        self._purge_expired(db, ttl=ttl)
        # Before the account: without Deezer, nothing is left behind.
        lists = self._lists(db, deezer=deezer)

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
        # In reverse: the lists start with the latest import.
        db.add_all(
            PlaylistService.without_tracks(source, user_id=user.user_id, deezer_id=deezer_id)
            for deezer_id, source in reversed(lists)
        )
        db.commit()
        return token_of(user, expires_delta=ttl)

    @staticmethod
    def _lists(db: Session, *, deezer: DemoDeezer) -> list[tuple[int, Album | dict[str, Any]]]:
        """The albums, then the Deezer page of the playlists. Their tracks wait until someone opens them."""
        settings = get_settings()
        album_ids, playlist_ids = settings.demo_album_ids, settings.demo_playlist_ids
        known = set(db.scalars(select(Album.album_id).where(Album.album_id.in_(album_ids), Album.tracks.any())))
        db.commit()  # gives the connection back while Deezer answers
        deezer.preload(album_ids=[i for i in album_ids if i not in known], playlist_ids=playlist_ids)

        for album_id in album_ids:
            if album_id not in known:
                get_album(db, album_id, deezer=deezer, issues=ImportIssues())
        query = select(Album).where(Album.album_id.in_(album_ids)).options(selectinload(Album.tracks))
        albums = {album.album_id: album for album in db.scalars(query)}
        return [(i, albums[i]) for i in album_ids] + [(i, deezer.get_playlist(i)) for i in playlist_ids]

    def sample(self, *, deezer: DeezerService) -> DemoSample:
        """Songs of the first demo album, without explicit ones. Of the first demo playlist, one per artist."""
        settings = get_settings()
        if not settings.demo_enabled:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The demo is not enabled")
        is_album = bool(settings.demo_album_ids)
        if is_album:
            info, tracks = deezer.get_album_with_tracks(settings.demo_album_ids[0])
        else:
            info = deezer.get_playlist(settings.demo_playlist_ids[0])
            tracks = deezer.get_playlist_tracks(settings.demo_playlist_ids[0])
        songs: dict[str, SampleTrack] = {}
        for track in tracks:
            artist = (track.get("artist") or {}).get("name")
            cover = (track.get("album") or {}).get("cover_big")
            name = _CREDITS.sub("", track.get("title") or "")
            if not artist or not cover or not name or track.get("explicit_lyrics"):
                continue
            songs.setdefault(name if is_album else artist, SampleTrack(title=name, artist=artist, cover_url=cover))
        return DemoSample(title=str(info.get("title") or ""), tracks=list(songs.values())[:SAMPLE_SIZE])

    @staticmethod
    def _purge_expired(db: Session, *, ttl: timedelta) -> None:
        cutoff = datetime.now(UTC) - ttl
        db.execute(delete(AppUser).where(AppUser.is_guest, AppUser.created_at < cutoff))
        db.commit()
