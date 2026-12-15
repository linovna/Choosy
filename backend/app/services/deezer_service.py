from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass
from typing import Any

import httpx
from fastapi import HTTPException, status

DEEZER_API_BASE = "https://api.deezer.com"

# Deezer preview URLs are signed and expire after a while, so the URL saved at import
# time eventually stops playing. Track details are refetched when a matchup is served
# and kept for a few minutes only.
TRACK_DETAILS_TTL_SECONDS = 10 * 60


@dataclass(frozen=True)
class TrackDetails:
    cover_url: str | None
    preview_url: str | None


class _TtlCache:
    def __init__(self, ttl_seconds: float, max_entries: int = 4096) -> None:
        self._ttl = ttl_seconds
        self._max = max_entries
        self._data: dict[int, tuple[float, TrackDetails]] = {}
        self._lock = threading.Lock()

    def get(self, key: int) -> TrackDetails | None:
        with self._lock:
            hit = self._data.get(key)
            if not hit:
                return None
            stored_at, value = hit
            if time.monotonic() - stored_at > self._ttl:
                del self._data[key]
                return None
            return value

    def set(self, key: int, value: TrackDetails) -> None:
        with self._lock:
            if len(self._data) >= self._max:
                self._data.clear()
            self._data[key] = (time.monotonic(), value)


_track_cache = _TtlCache(TRACK_DETAILS_TTL_SECONDS)
_http = httpx.Client(timeout=httpx.Timeout(10.0, connect=5.0))


class DeezerService:
    def _get_json(self, url: str) -> dict[str, Any]:
        try:
            resp = _http.get(url)
            resp.raise_for_status()
            data = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Deezer API error") from exc

        if not isinstance(data, dict):
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Unexpected Deezer response")
        if data.get("error"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deezer playlist not found or not public")
        return data

    @staticmethod
    def parse_playlist_id(playlist_url_or_id: str) -> int:
        raw = playlist_url_or_id.strip()
        if raw.isdigit():
            return int(raw)

        match = re.search(r"/playlist/(\d+)", raw)
        if match:
            return int(match.group(1))

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paste a Deezer playlist link or its numeric id",
        )

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}")

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        url = f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}/tracks?limit=100"
        tracks: list[dict[str, Any]] = []
        while url:
            payload = self._get_json(url)
            batch = payload.get("data", [])
            if not isinstance(batch, list):
                break
            tracks.extend([t for t in batch if isinstance(t, dict)])
            next_url = payload.get("next")
            url = next_url if isinstance(next_url, str) else ""
        return tracks

    def get_track_details(self, track_id: int) -> TrackDetails:
        """Cover and a fresh preview URL for one track. Never raises: a matchup still works without them."""
        cached = _track_cache.get(track_id)
        if cached:
            return cached
        try:
            payload = self._get_json(f"{DEEZER_API_BASE}/track/{track_id}")
        except HTTPException:
            return TrackDetails(cover_url=None, preview_url=None)

        cover = None
        album = payload.get("album")
        if isinstance(album, dict):
            for key in ("cover_big", "cover_xl", "cover_medium", "cover"):
                value = album.get(key)
                if isinstance(value, str) and value:
                    cover = value
                    break
        preview = payload.get("preview")
        details = TrackDetails(
            cover_url=cover,
            preview_url=preview if isinstance(preview, str) and preview else None,
        )
        _track_cache.set(track_id, details)
        return details
