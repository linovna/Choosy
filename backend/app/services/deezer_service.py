from __future__ import annotations

import logging
import re
import threading
import time
from collections import deque
from collections.abc import Callable
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.schemas.playlists import Kind

logger = logging.getLogger(__name__)

DEEZER_API_BASE = "https://api.deezer.com"

# Deezer allows 50 requests per 5 seconds and per IP address, hence for the whole server.
# Staying below leaves room for another program behind the same address.
MAX_REQUESTS = 40
WINDOW_SECONDS = 5.0
# Once Deezer refuses, insisting can only make it worse: no request at all for a while.
QUOTA_PAUSE_SECONDS = 10.0
BLOCKED_PAUSE_SECONDS = 5 * 60.0

QUOTA_ERROR_CODE = 4
SERVICE_BUSY_ERROR_CODE = 700

# One answer holds a long playlist; beyond, Deezer gives the link to the next page.
PAGE_SIZE = 2000


class DeezerGate:
    """Every request to Deezer goes through here: spaced out, and stopped when Deezer refuses."""

    def __init__(
        self, *, clock: Callable[[], float] = time.monotonic, sleep: Callable[[float], None] = time.sleep
    ) -> None:
        self._clock = clock
        self._sleep = sleep
        self._sent: deque[float] = deque()
        self._paused_until = 0.0
        self._lock = threading.Lock()

    def enter(self) -> None:
        """Waits for a free slot; raises while the gate is closed."""
        while True:
            with self._lock:
                now = self._clock()
                if now < self._paused_until:
                    raise _busy(self._paused_until - now)
                while self._sent and now - self._sent[0] >= WINDOW_SECONDS:
                    self._sent.popleft()
                if len(self._sent) < MAX_REQUESTS:
                    self._sent.append(now)
                    return
                wait = WINDOW_SECONDS - (now - self._sent[0])
            self._sleep(wait)

    def close(self, seconds: float) -> HTTPException:
        with self._lock:
            self._paused_until = max(self._paused_until, self._clock() + seconds)
        logger.warning("Deezer refused a request; none will be sent for %d s", seconds)
        return _busy(seconds)


def _busy(seconds: float) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Deezer is receiving too many requests. Try again in a moment",
        headers={"Retry-After": str(max(1, round(seconds)))},
    )


_gate = DeezerGate()
_http = httpx.Client(timeout=httpx.Timeout(10.0, connect=5.0))


class DeezerService:
    def _get_json(self, url: str) -> dict[str, Any]:
        _gate.enter()
        try:
            resp = _http.get(url)
            if resp.status_code in (403, 429):
                raise _gate.close(BLOCKED_PAUSE_SECONDS)
            resp.raise_for_status()
            data = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Deezer API error") from exc

        if not isinstance(data, dict):
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Unexpected Deezer response")
        # Deezer reports its errors, quota included, in a 200 answer.
        error = data.get("error")
        if error:
            code = error.get("code") if isinstance(error, dict) else None
            if code in (QUOTA_ERROR_CODE, SERVICE_BUSY_ERROR_CODE):
                raise _gate.close(QUOTA_PAUSE_SECONDS)
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found on Deezer, or not public")
        return data

    @staticmethod
    def parse_link(playlist_url_or_id: str) -> tuple[Kind, int]:
        """The kind and the Deezer id. A bare number is a playlist."""
        raw = playlist_url_or_id.strip()
        if raw.isdigit():
            return "playlist", int(raw)

        match = re.search(r"/(playlist|album)/(\d+)", raw)
        if match:
            return match.group(1), int(match.group(2))

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paste the Deezer link of a playlist or an album",
        )

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}")

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        return self._get_all(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}/tracks?limit={PAGE_SIZE}")

    def get_album(self, album_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/album/{album_id}")

    def get_album_tracks(self, album_id: int) -> list[dict[str, Any]]:
        """Every track with its album, like those of a playlist."""
        album = self.get_album(album_id)
        embedded = album.get("tracks") if isinstance(album.get("tracks"), dict) else {}
        tracks = embedded.get("data") or []
        # The album comes with its first 25 tracks only.
        if len(tracks) < int(album.get("nb_tracks") or 0):
            tracks = self._get_all(f"{DEEZER_API_BASE}/album/{album_id}/tracks?limit={PAGE_SIZE}")
        # Those of the longer list do not say which album they are from.
        return [{**t, "album": album} for t in tracks]

    def get_info(self, kind: Kind, deezer_id: int) -> dict[str, Any]:
        return self.get_album(deezer_id) if kind == "album" else self.get_playlist(deezer_id)

    def get_tracks(self, kind: Kind, deezer_id: int) -> list[dict[str, Any]]:
        return self.get_album_tracks(deezer_id) if kind == "album" else self.get_playlist_tracks(deezer_id)

    def _get_all(self, url: str) -> list[dict[str, Any]]:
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

    def get_track(self, track_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/track/{track_id}")
