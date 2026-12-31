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

from app.models.track import Track
from app.schemas.playlists import Kind
from app.services.deezer_service import DeezerService

# Enough for a duel: both 30-second previews, and some hesitation.
MARGIN_SECONDS = 2 * 60
# A track that left the Deezer playlist stays stale after a refresh, and one that has no preview stays without: do not
# ask for the playlist again.
PLAYLIST_REFRESH_SECONDS = 10 * 60
# After a failure, duels go on without sound for a while instead of waiting for Deezer one after the other.
RETRY_SECONDS = 30
# A duel does not need its previews: it waits less than an import.
DEEZER_TIMEOUT_SECONDS = 4.0
LOCK_WAIT_SECONDS = 5.0
# Tracks without a cover are rare: in one refresh, no more than these are looked for elsewhere.
MAX_TWINS = 3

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


def is_playable(track: Track) -> bool:
    return track.preview_url is not None and not is_stale(track)


def _is_worth_asking(track: Track, source: tuple[Kind, int]) -> bool:
    """
    A missing preview may come back: Deezer leaves it out according to the country it sees the server in (ADR-003).
    It is asked for again with its whole source, not alone.
    """
    return is_stale(track) or (track.preview_url is None and not _just_refreshed(source))


def _just_refreshed(source: tuple[Kind, int]) -> bool:
    return time.monotonic() - _refreshed_at.get(source, float("-inf")) < PLAYLIST_REFRESH_SECONDS


def media_of(payload: dict[str, Any]) -> dict[str, str | None]:
    """Cover and preview of a track, as Deezer describes it."""
    album = payload.get("album") if isinstance(payload.get("album"), dict) else {}
    preview = payload.get("preview")
    cover = album.get("cover_big") or album.get("cover_medium")
    return {
        "preview_url": preview if isinstance(preview, str) and preview else None,
        # Without a picture, Deezer gives an address with a hole in it, which leads to a grey square.
        "cover_url": cover if isinstance(cover, str) and "/cover//" not in cover else None,
    }


def isrc_of(payload: dict[str, Any]) -> str | None:
    """The code of the recording, the same under every number that Deezer gives it."""
    isrc = payload.get("isrc")
    return isrc.strip().upper() or None if isinstance(isrc, str) else None


class PreviewService:
    """
    Keeps preview URLs playable with as few Deezer requests as possible: one request renews every
    track of a playlist, and the result is stored, so it also serves the next duels and other users.
    """

    def ensure_playable(
        self, db: Session, *, source: tuple[Kind, int], tracks: Sequence[Track], deezer: DeezerService
    ) -> None:
        """
        `source` is the album or the playlist the tracks are from, by kind and Deezer id.
        Never raises: a duel works without sound. The session is committed before each wait, for Deezer or for
        another request, so that nobody holds a connection to the database meanwhile.
        """
        if not any(_is_worth_asking(t, source) for t in tracks):
            return
        key = source
        if time.monotonic() < _retry_at.get(key, 0):
            return
        db.commit()
        if not _locks[key].acquire(timeout=LOCK_WAIT_SECONDS):
            return
        try:
            # Another request may have renewed them, or failed to, while this one waited: they are read again.
            if time.monotonic() >= _retry_at.get(key, 0) and any(_is_worth_asking(t, key) for t in tracks):
                self._refresh_source(db, key=key, deezer=deezer)
                self._refresh_tracks(db, tracks=tracks, deezer=deezer)
        except HTTPException:
            _retry_at[key] = time.monotonic() + RETRY_SECONDS
        finally:
            _locks[key].release()

    def _refresh_source(self, db: Session, *, key: tuple[Kind, int], deezer: DeezerService) -> None:
        if _just_refreshed(key):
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
        for track in db.scalars(select(Track).where(Track.track_id.in_(payloads))):
            self._store(track, payloads[track.track_id])
        db.commit()
        self._find_covers(db, payloads=payloads, deezer=deezer)

    def _find_covers(self, db: Session, *, payloads: dict[int, dict[str, Any]], deezer: DeezerService) -> None:
        """A track taken off Deezer may have lost its cover: the same recording, put online again, has one. For a
        preview alone, the device asks, since what can be heard depends on the country (ADR-003)."""
        bare = db.scalars(select(Track).where(Track.track_id.in_(payloads), Track.cover_url.is_(None)).limit(MAX_TWINS))
        for track in bare.all():
            isrc = isrc_of(payloads[track.track_id])
            if not isrc:
                continue
            db.commit()
            try:
                self._store(track, deezer.get_same_recording(isrc))
            except HTTPException as exc:
                if exc.status_code != 404:
                    raise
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
        if media["preview_url"] or is_stale(track):  # an empty answer does not erase a preview that still plays
            track.preview_url = media["preview_url"]
        track.cover_url = media["cover_url"] or track.cover_url
        track.isrc = isrc_of(payload) or track.isrc
