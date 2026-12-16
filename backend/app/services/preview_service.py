from __future__ import annotations

import re
import threading
import time
from collections import defaultdict
from collections.abc import Sequence
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.services.deezer_service import DeezerService

# Enough for a duel: both 30-second previews, and some hesitation.
MARGIN_SECONDS = 2 * 60
# A track that left the Deezer playlist stays stale after a refresh: do not ask for the playlist again.
PLAYLIST_REFRESH_SECONDS = 10 * 60
# After a failure, duels go on without sound for a while instead of waiting for Deezer one after the other.
RETRY_SECONDS = 30
# A duel does not need its previews: it waits less than an import.
DEEZER_TIMEOUT_SECONDS = 4.0
LOCK_WAIT_SECONDS = 5.0

# By kind and Deezer id.
_refreshed_at: dict[tuple[str, int], float] = {}
_retry_at: dict[tuple[str, int], float] = {}
_locks: defaultdict[tuple[str, int], threading.Lock] = defaultdict(threading.Lock)


def expires_at(url: str | None) -> float:
    """Preview URLs are signed and carry their own end date, 15 minutes after Deezer gives them."""
    match = re.search(r"\bexp=(\d+)", url or "")
    return float(match.group(1)) if match else float("inf")


def is_stale(track: Track) -> bool:
    return track.preview_url is not None and expires_at(track.preview_url) < time.time() + MARGIN_SECONDS


def media_of(payload: dict[str, Any]) -> dict[str, str | None]:
    """Cover and preview of a track, as Deezer describes it."""
    album = payload.get("album") if isinstance(payload.get("album"), dict) else {}
    preview = payload.get("preview")
    cover = album.get("cover_big") or album.get("cover_medium")
    return {
        "preview_url": preview if isinstance(preview, str) and preview else None,
        "cover_url": cover if isinstance(cover, str) else None,
    }


class PreviewService:
    """
    Keeps preview URLs playable with as few Deezer requests as possible: one request renews every
    track of a playlist, and the result is stored, so it also serves the next duels and other users.
    """

    def ensure_playable(
        self, db: Session, *, playlist: Playlist, tracks: Sequence[Track], deezer: DeezerService
    ) -> None:
        """
        Never raises: a duel works without sound. The session is committed before each wait, for Deezer or for
        another request, so that nobody holds a connection to the database meanwhile.
        """
        if not any(is_stale(t) for t in tracks):
            return
        key = playlist.kind, playlist.deezer_id
        playlist_id = playlist.playlist_id
        if time.monotonic() < _retry_at.get(key, 0):
            return
        db.commit()
        if not _locks[key].acquire(timeout=LOCK_WAIT_SECONDS):
            return
        try:
            # Another request may have renewed them, or failed to, while this one waited: they are read again.
            if time.monotonic() >= _retry_at.get(key, 0) and any(is_stale(t) for t in tracks):
                self._refresh_playlist(db, key=key, playlist_id=playlist_id, deezer=deezer)
                self._refresh_tracks(db, tracks=tracks, deezer=deezer)
        except HTTPException:
            _retry_at[key] = time.monotonic() + RETRY_SECONDS
        finally:
            _locks[key].release()

    def _refresh_playlist(self, db: Session, *, key: tuple[str, int], playlist_id: int, deezer: DeezerService) -> None:
        if time.monotonic() - _refreshed_at.get(key, float("-inf")) < PLAYLIST_REFRESH_SECONDS:
            return
        db.commit()
        try:
            payloads = {t["id"]: t for t in deezer.get_tracks(*key) if isinstance(t.get("id"), int)}
        except HTTPException as exc:
            # Made private or deleted since the import: tracks are then renewed one by one.
            if exc.status_code != 404:
                raise
            payloads = {}
        _refreshed_at[key] = time.monotonic()
        for track in db.scalars(select(Track).join(PlaylistTrack).where(PlaylistTrack.playlist_id == playlist_id)):
            if track.track_id in payloads:
                self._store(track, payloads[track.track_id])
        db.commit()

    def _refresh_tracks(self, db: Session, *, tracks: Sequence[Track], deezer: DeezerService) -> None:
        for track in tracks:
            if not is_stale(track):
                continue
            track_id = track.track_id
            db.commit()
            try:
                self._store(track, deezer.get_track(track_id))
            except HTTPException as exc:
                if exc.status_code != 404:
                    raise
                track.preview_url = None  # gone from Deezer: do not ask at every duel
            db.commit()

    @staticmethod
    def _store(track: Track, payload: dict[str, Any]) -> None:
        media = media_of(payload)
        track.preview_url = media["preview_url"]
        track.cover_url = media["cover_url"] or track.cover_url
