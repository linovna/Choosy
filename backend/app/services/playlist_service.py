from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.ranking import INITIAL_RATING
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.services.deezer_service import DeezerService
from app.services.preview_service import expires_at, media_of


@dataclass
class ImportIssue:
    title: str
    artist: str
    reason: str


@dataclass
class ImportResult:
    status: str
    playlist: Playlist | None
    skipped: list[ImportIssue] = field(default_factory=list)
    without_preview: list[ImportIssue] = field(default_factory=list)


@dataclass
class SyncResult:
    playlist: Playlist
    added: list[Track]
    returned: list[Track]
    gone: list[Track]


def _track_label(t: dict[str, Any]) -> dict[str, str]:
    artist = t.get("artist") if isinstance(t.get("artist"), dict) else {}
    return {
        "title": str(t.get("title") or "Untitled").strip(),
        "artist": str(artist.get("name") or "Unknown artist").strip(),
    }


def _track_values(t: dict[str, Any]) -> dict[str, Any]:
    track_id = t["id"]
    artist = t.get("artist") if isinstance(t.get("artist"), dict) else {}
    album = t.get("album") if isinstance(t.get("album"), dict) else {}
    return {
        "title": str(t.get("title") or "").strip() or f"Track {track_id}",
        "artist": str(artist.get("name") or "").strip() or "Unknown artist",
        "album": str(album.get("title") or "").strip() or "Unknown album",
        "duration_sec": int(t.get("duration") or 0),
        **media_of(t),
    }


def _catalog_tracks(payload: list[dict[str, Any]], report: ImportResult) -> dict[int, dict[str, Any]]:
    """The tracks that can be ranked, by id; the others go to the report."""
    rows: dict[int, dict[str, Any]] = {}
    for t in payload:
        track_id = t.get("id")
        label = _track_label(t)
        if not isinstance(track_id, int) or track_id <= 0:
            # Files a user uploaded to their own Deezer library are not in the public catalog.
            report.skipped.append(ImportIssue(**label, reason="Not in Deezer's public catalog"))
            continue
        if track_id in rows:
            report.skipped.append(ImportIssue(**label, reason="Duplicate in the playlist"))
            continue
        rows[track_id] = t
        if not t.get("preview") or t.get("readable") is False:
            report.without_preview.append(ImportIssue(**label, reason="No audio preview on Deezer"))
    return rows


def _save_tracks(db: Session, rows: dict[int, dict[str, Any]]) -> None:
    """Creates or refreshes the tracks, which all playlists share."""
    known = {tr.track_id: tr for tr in db.scalars(select(Track).where(Track.track_id.in_(rows)))}
    for track_id, t in rows.items():
        values = _track_values(t)
        track = known.get(track_id)
        if track:
            if track.preview_url and expires_at(track.preview_url) > expires_at(values["preview_url"]):
                values["preview_url"] = track.preview_url
            for key, value in values.items():
                setattr(track, key, value)
        else:
            db.add(Track(track_id=track_id, **values))


class PlaylistService:
    def list_playlists(self, db: Session, *, user_id: int) -> list[Playlist]:
        return list(
            db.scalars(select(Playlist).where(Playlist.user_id == user_id).order_by(Playlist.playlist_id.desc()))
        )

    def get_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> Playlist:
        playlist = db.scalar(
            select(Playlist)
            .where(Playlist.user_id == user_id, Playlist.playlist_id == playlist_id)
            .options(joinedload(Playlist.playlist_tracks))
        )
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        return playlist

    def update_playlist(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        title: str | None,
        picture_med: str | None,
        picture_big: str | None,
    ) -> Playlist:
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        if title is not None:
            playlist.title = title
        if picture_med is not None:
            playlist.picture_med = picture_med
        if picture_big is not None:
            playlist.picture_big = picture_big

        db.add(playlist)
        db.commit()
        db.refresh(playlist)
        return playlist

    def delete_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> None:
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        db.delete(playlist)
        db.commit()

    def import_from_deezer(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_url_or_id: str,
        overwrite: bool,
        deezer: DeezerService,
    ) -> ImportResult:
        deezer_playlist_id = deezer.parse_playlist_id(playlist_url_or_id)

        existing = db.scalar(
            select(Playlist).where(
                Playlist.user_id == user_id,
                Playlist.deezer_playlist_id == deezer_playlist_id,
            )
        )
        if existing and not overwrite:
            return ImportResult(status="exists", playlist=existing)

        # Everything Deezer-side is fetched before touching the database, so a network
        # failure never leaves the user without the playlist they asked to overwrite.
        playlist_payload = deezer.get_playlist(deezer_playlist_id)
        tracks_payload = deezer.get_playlist_tracks(deezer_playlist_id)

        report = ImportResult(status="imported", playlist=None)
        rows = _catalog_tracks(tracks_payload, report)

        title = str(playlist_payload.get("title") or "").strip() or f"Deezer playlist {deezer_playlist_id}"
        description = playlist_payload.get("description")
        picture_med = playlist_payload.get("picture_medium") or playlist_payload.get("picture")
        picture_big = playlist_payload.get("picture_big") or playlist_payload.get("picture_xl")

        try:
            if existing:
                db.delete(existing)
                db.flush()

            playlist = Playlist(
                user_id=user_id,
                deezer_playlist_id=deezer_playlist_id,
                title=title,
                description=description if isinstance(description, str) else None,
                nb_tracks=len(rows),
                duration_sec=sum(int(t.get("duration") or 0) for t in rows.values()),
                picture_med=picture_med if isinstance(picture_med, str) else None,
                picture_big=picture_big if isinstance(picture_big, str) else None,
            )
            db.add(playlist)
            db.flush()

            _save_tracks(db, rows)
            db.add_all(PlaylistTrack(playlist_id=playlist.playlist_id, track_id=track_id) for track_id in rows)
            db.commit()
        except Exception as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not save the playlist"
            ) from exc

        db.refresh(playlist)
        report.playlist = playlist
        return report

    def sync_from_deezer(self, db: Session, *, user_id: int, playlist_id: int, deezer: DeezerService) -> SyncResult:
        """
        Follows the Deezer playlist without losing the ranking: ratings and duels are never erased.
        Title and cover are left alone, since the user can change them here.
        """
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        # Asked before the lock: duels must not wait for Deezer.
        payload = deezer.get_playlist_tracks(playlist.deezer_playlist_id)
        rows = _catalog_tracks(payload, ImportResult(status="imported", playlist=playlist))

        # One update at a time: two of them would add the same tracks twice. Duels can still be saved meanwhile.
        db.execute(
            select(Playlist.playlist_id).where(Playlist.playlist_id == playlist_id).with_for_update(key_share=True)
        )
        _save_tracks(db, rows)
        db.flush()
        links = {
            pt.track_id: pt
            for pt in db.scalars(
                select(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == playlist_id)
                .options(joinedload(PlaylistTrack.track))
                .execution_options(populate_existing=True)
            )
        }

        added = [track_id for track_id in rows if track_id not in links]
        returned = [pt for pt in links.values() if pt.hidden == "gone" and pt.track_id in rows]
        gone = [pt for pt in links.values() if pt.hidden is None and pt.track_id not in rows]
        db.add_all(PlaylistTrack(playlist_id=playlist_id, track_id=track_id) for track_id in added)
        for pt in returned:
            pt.hidden = None
        for pt in gone:
            pt.hidden = "gone"
        db.flush()

        playlist.nb_tracks, playlist.duration_sec = db.execute(
            select(func.count(), func.coalesce(func.sum(Track.duration_sec), 0))
            .select_from(PlaylistTrack)
            .join(Track)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
        ).one()
        db.commit()
        db.refresh(playlist)
        new_tracks = {t.track_id: t for t in db.scalars(select(Track).where(Track.track_id.in_(added)))}
        return SyncResult(
            playlist=playlist,
            added=[new_tracks[track_id] for track_id in added],
            returned=[pt.track for pt in returned],
            gone=[pt.track for pt in gone],
        )

    def remove_track(self, db: Session, *, user_id: int, playlist_id: int, track_id: int) -> Playlist:
        playlist = self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        pt = db.get(PlaylistTrack, (playlist_id, track_id))
        if not pt or pt.hidden:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")
        duration = int(pt.track.duration_sec or 0)
        # Comparisons involving the track go too, so the history stays consistent with the playlist.
        db.execute(
            delete(Comparison).where(
                Comparison.playlist_id == playlist_id,
                or_(Comparison.track_a_id == track_id, Comparison.track_b_id == track_id),
            )
        )
        # The row stays, emptied: without it, the next update from Deezer would bring the track back.
        pt.hidden = "removed"
        pt.elo_rating = INITIAL_RATING
        pt.matches_played = pt.wins = pt.losses = pt.draws = 0
        playlist.nb_tracks = max(0, playlist.nb_tracks - 1)
        playlist.duration_sec = max(0, playlist.duration_sec - duration)
        db.commit()
        db.refresh(playlist)
        return playlist

    def list_ranked_tracks(self, db: Session, *, user_id: int, playlist_id: int) -> list[PlaylistTrack]:
        self.get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        rows = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
            .options(joinedload(PlaylistTrack.track))
            .order_by(PlaylistTrack.elo_rating.desc(), PlaylistTrack.track_id.asc())
        )
        return list(rows)
