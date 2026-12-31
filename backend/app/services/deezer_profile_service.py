"""What someone has on Deezer, to choose what to import. Only the id of their profile is kept."""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.schemas.deezer_profile import DeezerListPublic, DeezerProfilePublic
from app.services.deezer_service import DeezerService


class DeezerProfileService:
    def choose(self, db: Session, *, user: AppUser, deezer_id: int, deezer: DeezerService) -> DeezerProfilePublic:
        """Kept only once it could be read: a private one is of no use."""
        profile = self._read(db, deezer_id, deezer)
        user.deezer_profile_id = deezer_id
        db.commit()
        return profile

    def get(self, db: Session, *, user: AppUser, deezer: DeezerService) -> DeezerProfilePublic:
        if user.deezer_profile_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No Deezer profile yet")
        return self._read(db, user.deezer_profile_id, deezer)

    def forget(self, db: Session, *, user: AppUser) -> None:
        user.deezer_profile_id = None
        db.commit()

    @staticmethod
    def _read(db: Session, deezer_id: int, deezer: DeezerService) -> DeezerProfilePublic:
        db.commit()  # gives the connection back while Deezer answers
        try:
            person = deezer.get_user(deezer_id)
            albums = deezer.get_user_albums(deezer_id)
            playlists = deezer.get_user_playlists(deezer_id)
        except HTTPException as exc:
            if exc.status_code != status.HTTP_404_NOT_FOUND:
                raise
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="This Deezer profile is private or does not exist. Make it public in the settings of Deezer, "
                "or paste the link of an album",
            ) from exc
        albums.sort(key=lambda a: -int(a.get("time_add") or 0))
        # By id: an album and the one that replaces it can both be favourites.
        current = {a["id"]: a for a in map(_in_catalogue, albums) if a and _can_be_ranked(a)}
        found = [_public_playlist(p, deezer_id) for p in playlists if _can_be_ranked(p)]
        return DeezerProfilePublic(
            deezer_id=deezer_id,
            name=str(person.get("name") or "Deezer"),
            albums=[_public_album(a) for a in current.values()],
            playlists=sorted(found, key=lambda p: (p.is_followed, not p.is_loved)),
        )


def _in_catalogue(album: dict[str, Any]) -> dict[str, Any] | None:
    """Old favourites often left the catalogue: Deezer then names the same album under another id, or nothing."""
    if album.get("available") is not False:
        return album
    other = album.get("alternative") or {}
    return {**album, "id": other.get("id")} if other.get("available") else None


def _can_be_ranked(item: dict[str, Any]) -> bool:
    """A single has nothing to rank."""
    return isinstance(item.get("id"), int) and int(item.get("nb_tracks") or 0) >= 2


def _public_album(album: dict[str, Any]) -> DeezerListPublic:
    return DeezerListPublic(
        kind="album",
        deezer_id=album["id"],
        title=str(album.get("title") or "Untitled"),
        author=(album.get("artist") or {}).get("name"),
        nb_tracks=album["nb_tracks"],
        picture_med=album.get("cover_medium"),
        picture_big=album.get("cover_big"),
    )


def _public_playlist(playlist: dict[str, Any], deezer_user_id: int) -> DeezerListPublic:
    creator = playlist.get("creator") or {}
    return DeezerListPublic(
        kind="playlist",
        deezer_id=playlist["id"],
        title=str(playlist.get("title") or "Untitled"),
        author=creator.get("name"),
        nb_tracks=playlist["nb_tracks"],
        picture_med=playlist.get("picture_medium"),
        picture_big=playlist.get("picture_big"),
        is_followed=creator.get("id") != deezer_user_id,
        # That of someone else can be followed too: it is then a playlist like any other.
        is_loved=playlist.get("is_loved_track") is True and creator.get("id") == deezer_user_id,
    )
