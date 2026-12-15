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

# By kind and Deezer id.
_refreshed_at: dict[tuple[str, int], float] = {}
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
        """Never raises: a duel works without sound."""
        if not any(is_stale(t) for t in tracks):
            return
        with _locks[playlist.kind, playlist.deezer_playlist_id]:
            # Another request may have renewed them while this one waited.
            for track in tracks:
                db.refresh(track)
            try:
                if any(is_stale(t) for t in tracks):
                    self._refresh_playlist(db, playlist=playlist, deezer=deezer)
                for track in tracks:
                    if is_stale(track):
                        self._store(track, deezer.get_track(track.track_id))
            except HTTPException:
                pass
            db.commit()

    def _refresh_playlist(self, db: Session, *, playlist: Playlist, deezer: DeezerService) -> None:
        key = playlist.kind, playlist.deezer_playlist_id
        if time.monotonic() - _refreshed_at.get(key, float("-inf")) < PLAYLIST_REFRESH_SECONDS:
            return
        _refreshed_at[key] = time.monotonic()
        try:
            payloads = {t["id"]: t for t in deezer.get_tracks(*key) if isinstance(t.get("id"), int)}
        except HTTPException as exc:
            # Made private or deleted since the import: tracks are then renewed one by one.
            if exc.status_code == 404:
                return
            del _refreshed_at[key]
            raise
        tracks = db.scalars(select(Track).join(PlaylistTrack).where(PlaylistTrack.playlist_id == playlist.playlist_id))
        for track in tracks:
            if track.track_id in payloads:
                self._store(track, payloads[track.track_id])

    @staticmethod
    def _store(track: Track, payload: dict[str, Any]) -> None:
        media = media_of(payload)
        track.preview_url = media["preview_url"]
        track.cover_url = media["cover_url"] or track.cover_url
