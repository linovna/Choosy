from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

import httpx
from fastapi import HTTPException, status


DEEZER_API_BASE = "https://api.deezer.com"


class DeezerService:
    def _get_json(self, url: str) -> dict[str, Any]:
        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.get(url)
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Deezer API error") from exc

        if isinstance(data, dict) and data.get("error"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Deezer resource")
        if not isinstance(data, dict):
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Unexpected Deezer response")
        return data

    @staticmethod
    def parse_playlist_id(playlist_url_or_id: str) -> int:
        raw = playlist_url_or_id.strip()
        if raw.isdigit():
            return int(raw)

        match = re.search(r"/playlist/(\d+)", raw)
        if match:
            return int(match.group(1))

        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Could not parse Deezer playlist id")

    def get_playlist(self, deezer_playlist_id: int) -> dict[str, Any]:
        return self._get_json(f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}")

    def get_playlist_tracks(self, deezer_playlist_id: int) -> list[dict[str, Any]]:
        url = f"{DEEZER_API_BASE}/playlist/{deezer_playlist_id}/tracks"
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

    @lru_cache(maxsize=2048)
    def get_track_cover_image_url(self, track_id: int) -> str | None:
        payload = self._get_json(f"{DEEZER_API_BASE}/track/{track_id}")
        album = payload.get("album")
        if not isinstance(album, dict):
            return None
        for key in ("cover_big", "cover_medium", "cover"):
            value = album.get(key)
            if isinstance(value, str) and value:
                return value
        return None

