from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, lazyload, load_only

from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.playlists import Kind
from app.services.access import counted_for_everyone, played_in_groups_of, visible_to
from app.services.catalog_service import release_date_of
from app.services.deezer_service import DeezerService
from app.services.preview_service import PreviewService, is_stale, isrc_of


class TrackService:
    def playable_preview(self, db: Session, *, viewer: AppUser, track_id: int, deezer: DeezerService) -> str | None:
        """The preview of a track this person may look at. It may wait for Deezer."""
        track, source = self._seen_by(db, viewer=viewer, track_id=track_id)
        if not track or not source:
            return None
        PreviewService().ensure_playable(db, source=source, tracks=(track,), deezer=deezer)
        return None if is_stale(track) else track.preview_url

    def release_date(self, db: Session, *, viewer: AppUser, track_id: int, deezer: DeezerService) -> date | None:
        """When the album of a track this person may look at came out. Deezer is asked once, for everyone."""
        track, source = self._seen_by(db, viewer=viewer, track_id=track_id)
        if not track or not source:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found")
        if track.release_date is None:
            db.commit()  # gives the connection back while Deezer answers
            found = deezer.get_track(track_id)
            track.release_date, track.isrc = release_date_of(found), isrc_of(found) or track.isrc
            db.commit()
        return track.release_date

    @staticmethod
    def _seen_by(db: Session, *, viewer: AppUser, track_id: int) -> tuple[Track | None, tuple[Kind, int] | None]:
        """The track, and the album or the playlist it comes from. No source: this person may not look at it."""
        playlist = db.scalar(
            select(Playlist)
            .join(PlaylistTrack, PlaylistTrack.playlist_id == Playlist.playlist_id)
            .where(
                PlaylistTrack.track_id == track_id,
                or_(visible_to(viewer), counted_for_everyone(), played_in_groups_of(viewer)),
                PlaylistTrack.hidden.is_(None),
            )
            # Enough to ask Deezer for it.
            .options(load_only(Playlist.album_id, Playlist.deezer_playlist_id), lazyload(Playlist.album))
            .limit(1)
        )
        track = db.get(Track, track_id)
        if playlist:
            return track, (playlist.kind, playlist.deezer_id)
        if track and track.album_id:
            return track, ("album", track.album_id)  # anyone may open any album, ranked or not
        return track, None
