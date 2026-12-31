from __future__ import annotations

import logging
import re
import threading
import time
from collections import deque
from collections.abc import Callable
from typing import Any
from urllib.parse import quote, urlencode

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.language import Said
from app.core.limits import HOUR, IMPORT_REQUESTS_AN_HOUR
from app.schemas.playlists import Kind, LinkKind
from app.services.rate_limit_service import RateLimitService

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
MAX_PAGES = 10
# More than any artist one ranks has: only composers and "Various Artists" go beyond.
MOST_ALBUMS = 500

# Each waiting request holds a thread of the server: better refuse a few than block everyone.
MAX_WAIT_SECONDS = 5.0
MAX_AT_ONCE = 15
SLOT_WAIT_SECONDS = 2.0
# Of both, what imports may take: they come in number, and must leave room for the searches and the previews.
MAX_REQUESTS_FOR_IMPORTS = 25
MAX_IMPORTS_AT_ONCE = 9

# The apps that draw a link do not wait long for its picture.
IMAGE_TIMEOUT_SECONDS = 3.0
# What "Share" gives in the app of Deezer: an address that only leads to the real one.
SHORT_LINK = re.compile(r"link\.deezer\.com/s/([A-Za-z0-9_-]{1,64})")
MAX_REDIRECTS = 3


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

    def enter(self, *, room: int = MAX_REQUESTS) -> None:
        """Waits for a free slot; raises while the gate is closed, or when the wait is too long. ``room``: how many
        requests there may be in the window, those of everyone, for this one to go."""
        deadline = self._clock() + MAX_WAIT_SECONDS
        while True:
            with self._lock:
                now = self._clock()
                if now < self._paused_until:
                    raise _busy(self._paused_until - now)
                while self._sent and now - self._sent[0] >= WINDOW_SECONDS:
                    self._sent.popleft()
                if len(self._sent) < room:
                    self._sent.append(now)
                    return
                wait = WINDOW_SECONDS - (now - self._sent[len(self._sent) - room])
                if now + wait > deadline:
                    raise _busy(wait)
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


def _incomplete() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY, detail="Deezer gave an incomplete answer. Try again in a moment"
    )


def _read_link(link: str) -> tuple[LinkKind, int] | None:
    match = re.search(r"/(playlist|album|profile)/([0-9]{1,18})(?![0-9])", link)
    return (match.group(1), int(match.group(2))) if match else None


_gate = DeezerGate()
_slots = threading.BoundedSemaphore(MAX_AT_ONCE)
_import_slots = threading.BoundedSemaphore(MAX_IMPORTS_AT_ONCE)
_http = httpx.Client(timeout=httpx.Timeout(10.0, connect=5.0))


class DeezerService:
    # Of the window of the gate.
    _room = MAX_REQUESTS

    def __init__(self, *, timeout: float | None = None) -> None:
        """`timeout`, in seconds, for a page that can do without the answer."""
        self._timeout = httpx.USE_CLIENT_DEFAULT if timeout is None else timeout

    def _get_json(self, url: str) -> dict[str, Any]:
        if not _slots.acquire(timeout=SLOT_WAIT_SECONDS):
            raise _busy(WINDOW_SECONDS)
        try:
            return self._ask(url)
        finally:
            _slots.release()

    def _ask(self, url: str) -> dict[str, Any]:
        _gate.enter(room=self._room)
        try:
            resp = _http.get(url, timeout=self._timeout)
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
    def parse_link(link: str) -> tuple[Kind, int]:
        """The kind and the Deezer id."""
        found = _read_link(link)
        if found and found[0] != "profile":
            return found

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paste the Deezer link of a playlist or an album",
        )

    def open_link(self, link: str) -> tuple[LinkKind, int]:
        """What a link leads to, a short one included, whatever text comes with it."""
        found = _read_link(link)
        short = SHORT_LINK.search(link)
        if not found and short:
            found = self._follow(f"https://link.deezer.com/s/{short.group(1)}")
        if found:
            return found
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paste the Deezer link of an album, a playlist or a profile",
        )

    def _follow(self, url: str) -> tuple[LinkKind, int] | None:
        """Reads where a short link leads, without opening the page. It is not the API: the quota does not count it."""
        for _ in range(MAX_REDIRECTS):
            try:
                resp = _http.get(url, timeout=self._timeout)
            except httpx.HTTPError as exc:
                raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Deezer did not answer") from exc
            if not resp.has_redirect_location:
                return None
            target = resp.url.join(resp.headers["location"])
            # Nowhere else: the server must not be sent to an address of someone's choice.
            if target.scheme != "https" or not target.host.endswith(".deezer.com"):
                return None
            found = _read_link(target.path)
            if found:
                return found
            url = str(target)
        return None

    def get_user(self, deezer_user_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/user/{deezer_user_id}")

    def get_user_albums(self, deezer_user_id: int) -> list[dict[str, Any]]:
        """The favourite ones. Not found when the profile is private."""
        return self._get_all(f"{DEEZER_API_BASE}/user/{deezer_user_id}/albums?limit={PAGE_SIZE}")

    def get_user_playlists(self, deezer_user_id: int) -> list[dict[str, Any]]:
        """The public ones, those of other people that they follow included."""
        return self._get_all(f"{DEEZER_API_BASE}/user/{deezer_user_id}/playlists?limit={PAGE_SIZE}")

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}")

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        return self._get_all(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}/tracks?limit={PAGE_SIZE}")

    def get_album(self, album_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/album/{album_id}")

    def search_albums(self, text: str, *, limit: int) -> list[dict[str, Any]]:
        """Best matches first."""
        found = self._get_json(f"{DEEZER_API_BASE}/search/album?{urlencode({'q': text, 'limit': limit})}").get("data")
        return [a for a in found if isinstance(a, dict)] if isinstance(found, list) else []

    def search_tracks(self, text: str, *, limit: int) -> list[dict[str, Any]]:
        """Best matches first, each with its album."""
        found = self._get_json(f"{DEEZER_API_BASE}/search/track?{urlencode({'q': text, 'limit': limit})}").get("data")
        return [t for t in found if isinstance(t, dict)] if isinstance(found, list) else []

    def search_artists(self, name: str, *, limit: int) -> list[dict[str, Any]]:
        """Best matches first."""
        found = self._get_json(f"{DEEZER_API_BASE}/search/artist?{urlencode({'q': name, 'limit': limit})}").get("data")
        return [a for a in found if isinstance(a, dict)] if isinstance(found, list) else []

    def get_artist_albums(self, artist_id: int) -> list[dict[str, Any]]:
        """Singles included; they do not say how many tracks they have."""
        found = self._get_json(f"{DEEZER_API_BASE}/artist/{artist_id}/albums?limit={MOST_ALBUMS}").get("data")
        return [a for a in found if isinstance(a, dict)] if isinstance(found, list) else []

    def get_artist(self, artist_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/artist/{artist_id}")

    def get_album_with_tracks(self, album_id: int) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        """The album, and every track with its album, like those of a playlist."""
        album = self.get_album(album_id)
        embedded = album.get("tracks") if isinstance(album.get("tracks"), dict) else {}
        tracks = embedded.get("data") or []
        # The album comes with its first 25 tracks only.
        if len(tracks) < int(album.get("nb_tracks") or 0):
            tracks = self.get_album_tracks(album_id)
        # Those of the longer list do not say which album they are from.
        return album, [{**t, "album": album} for t in tracks]

    def get_album_tracks(self, album_id: int) -> list[dict[str, Any]]:
        """With their ISRC, which those that come with the album do not have."""
        return self._get_all(f"{DEEZER_API_BASE}/album/{album_id}/tracks?limit={PAGE_SIZE}")

    def get_tracks(self, kind: Kind, deezer_id: int) -> list[dict[str, Any]]:
        if kind == "album":
            return self.get_album_with_tracks(deezer_id)[1]
        return self.get_playlist_tracks(deezer_id)

    def _get_all(self, url: str) -> list[dict[str, Any]]:
        """Every page, or an error: a list taken as complete when it is not would drop tracks from a ranking."""
        tracks: list[dict[str, Any]] = []
        for _ in range(MAX_PAGES):
            payload = self._get_json(url)
            batch = payload.get("data")
            if not isinstance(batch, list):
                raise _incomplete()
            tracks.extend([t for t in batch if isinstance(t, dict)])
            url = payload.get("next")
            if not url:
                if not tracks and payload.get("total"):
                    raise _incomplete()
                return tracks
            if not isinstance(url, str) or not url.startswith(f"{DEEZER_API_BASE}/"):
                raise _incomplete()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=Said("More than {n} tracks is too many", n=MAX_PAGES * PAGE_SIZE),
        )

    @staticmethod
    def get_image(url: str) -> bytes | None:
        """A cover, if it comes quickly. From the image servers of Deezer, which do not count in the quota."""
        if not (httpx.URL(url).host or "").endswith(".dzcdn.net"):
            return None
        try:
            resp = _http.get(url, timeout=IMAGE_TIMEOUT_SECONDS)
            resp.raise_for_status()
        except httpx.HTTPError:
            return None
        return resp.content

    def get_track(self, track_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/track/{track_id}")

    def get_same_recording(self, isrc: str) -> dict[str, Any]:
        """The track that Deezer gives today for a recording. An album put online again has new tracks, and the former
        ones, still in the playlists, can no longer be heard here."""
        return self._get_json(f"{DEEZER_API_BASE}/track/isrc:{quote(isrc, safe='')}")


class ImportDeezer(DeezerService):
    """For an import, which may be one of many: it takes only its share of what Deezer allows, and of the hour, counted
    for all the copies of the API. The session is committed before each request."""

    _room = MAX_REQUESTS_FOR_IMPORTS

    def __init__(self, db: Session) -> None:
        super().__init__()
        self._db = db

    def _get_json(self, url: str) -> dict[str, Any]:
        RateLimitService().hit(
            self._db,
            key="import-requests",
            limit=IMPORT_REQUESTS_AN_HOUR,
            seconds=HOUR,
            refusal="Many people are importing music right now. Try again in an hour",
        )
        if not _import_slots.acquire(timeout=SLOT_WAIT_SECONDS):
            raise _busy(WINDOW_SECONDS)
        try:
            return super()._get_json(url)
        finally:
            _import_slots.release()
