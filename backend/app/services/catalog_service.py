"""What everyone shares: the tracks and the albums, as Deezer describes them."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.language import Said, say, spoken
from app.models.album import Album
from app.models.track import Track
from app.services.deezer_service import DeezerService
from app.services.preview_service import expires_at, isrc_of, media_of

NO_PREVIEW = Said("No audio preview on Deezer")


@dataclass
class ImportIssue:
    title: str
    artist: str
    reason: str


@dataclass
class ImportIssues:
    skipped: list[ImportIssue] = field(default_factory=list)
    without_preview: list[ImportIssue] = field(default_factory=list)


def _label(t: dict[str, Any]) -> dict[str, str]:
    artist = t.get("artist") if isinstance(t.get("artist"), dict) else {}
    return {
        "title": str(t.get("title") or "Untitled").strip(),
        "artist": str(artist.get("name") or "Unknown artist").strip(),
    }


def track_values(t: dict[str, Any]) -> dict[str, Any]:
    track_id = t["id"]
    artist = t.get("artist") if isinstance(t.get("artist"), dict) else {}
    album = t.get("album") if isinstance(t.get("album"), dict) else {}
    return {
        "title": str(t.get("title") or "").strip() or f"Track {track_id}",
        "artist": str(artist.get("name") or "").strip() or "Unknown artist",
        "album": str(album.get("title") or "").strip() or "Unknown album",
        "duration_sec": duration_of(t),
        "isrc": isrc_of(t),
        **media_of(t),
    }


def duration_of(t: dict[str, Any]) -> int:
    duration = t.get("duration")
    return duration if isinstance(duration, int) and 0 <= duration < 24 * 3600 else 0


def catalog_tracks(payload: list[dict[str, Any]], issues: ImportIssues) -> dict[int, dict[str, Any]]:
    """The tracks that can be ranked, by id; the others go to the issues."""
    rows: dict[int, dict[str, Any]] = {}
    for t in payload:
        track_id = t.get("id")
        label = _label(t)
        if not isinstance(track_id, int) or track_id <= 0:
            # Files a user uploaded to their own Deezer library are not in the public catalog.
            issues.skipped.append(ImportIssue(**label, reason=say("Not in Deezer's public catalog", spoken())))
            continue
        if track_id in rows:
            issues.skipped.append(ImportIssue(**label, reason=say("Duplicate in the list", spoken())))
            continue
        rows[track_id] = t
        if not t.get("preview") or t.get("readable") is False:
            issues.without_preview.append(ImportIssue(**label, reason=say(NO_PREVIEW, spoken())))
    if not rows:
        # Never replaces a ranking by nothing, whether the list is really empty or Deezer has a problem.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="There is no track to rank in it")
    return rows


def save_tracks(
    db: Session, rows: dict[int, dict[str, Any]], *, album_id: int | None = None, released: date | None = None
) -> None:
    """Creates or refreshes the tracks; with an album, `rows` are all its tracks, in order."""
    if not rows:
        return
    known = dict(db.execute(select(Track.track_id, Track.preview_url).where(Track.track_id.in_(rows))).all())
    tracks = []
    for position, (track_id, t) in enumerate(rows.items(), start=1):
        values = {"track_id": track_id, **track_values(t)}
        if album_id is not None:
            values |= {"album_id": album_id, "album_position": position, "release_date": released}
        # A link without an end date may be dead: only a later date, or no new link, is a reason to keep the old one.
        new_end = expires_at(values["preview_url"]) if values["preview_url"] else 0
        if float("inf") > expires_at(known.get(track_id)) > new_end:
            values["preview_url"] = known[track_id]
        tracks.append(values)

    # One statement to create or refresh: someone else may be importing the same tracks right now. Always in the
    # same order, so that two imports cannot block each other.
    dialect = sqlite if db.get_bind().dialect.name == "sqlite" else postgresql
    insert = dialect.insert(Track.__table__)
    changes = {column: insert.excluded[column] for column in tracks[0] if column != "track_id"}
    # The songs that come with an album do not say theirs.
    changes["isrc"] = func.coalesce(insert.excluded.isrc, Track.isrc)
    db.execute(
        insert.on_conflict_do_update(index_elements=["track_id"], set_=changes),
        sorted(tracks, key=lambda values: values["track_id"]),
    )


def release_date_of(info: dict[str, Any]) -> date | None:
    try:
        return date.fromisoformat(str(info.get("release_date")))
    except ValueError:  # "0000-00-00" when Deezer does not know
        return None


def save_album(db: Session, album_id: int, info: dict[str, Any], rows: dict[int, dict[str, Any]]) -> Album:
    """Creates or refreshes the album and its list of tracks, for everyone. The rankings are not touched."""
    album = db.get(Album, album_id, with_for_update=True) or Album(album_id=album_id)
    label = _label(info)
    album.title, album.artist = label["title"], label["artist"]
    album.release_date = release_date_of(info)
    album.cover_med = info.get("cover_medium")
    album.cover_big = info.get("cover_big")
    album.synced_at = func.current_timestamp()
    db.add(album)
    db.flush()
    db.execute(
        update(Track)
        .where(Track.album_id == album_id, Track.track_id.not_in(rows))
        .values(album_id=None, album_position=None)
    )
    save_tracks(db, rows, album_id=album_id, released=album.release_date)
    db.flush()
    return album


def get_album(db: Session, album_id: int, *, deezer: DeezerService, issues: ImportIssues) -> Album:
    """
    The album, taken from Deezer the first time someone opens or ranks it only. It is locked until the next commit: the
    cleanup cannot delete it before the caller saves its ranking, nor an update change its tracks.
    """
    in_use = {"read": True, "key_share": True}
    album = db.get(Album, album_id, with_for_update=in_use)
    if not album or not album.tracks:
        db.commit()  # gives the connection back while Deezer answers
        info, tracks = deezer.get_album_with_tracks(album_id)
        rows = catalog_tracks(tracks, issues)
        try:
            save_album(db, album_id, info, rows)
            db.commit()
        except IntegrityError as exc:
            # Someone else imported it at the same moment: theirs is as good.
            db.rollback()
            if not db.get(Album, album_id):
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not save the album"
                ) from exc
        return db.get(Album, album_id, with_for_update=in_use, populate_existing=True)
    issues.without_preview += [
        ImportIssue(title=t.title, artist=t.artist, reason=say(NO_PREVIEW, spoken()))
        for t in album.tracks
        if not t.preview_url
    ]
    return album
