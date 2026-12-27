from sqlalchemy import or_, select
from sqlalchemy.orm import Session, lazyload, load_only

from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.services.access import counted_for_everyone, played_in_groups_of, visible_to
from app.services.deezer_service import DeezerService
from app.services.preview_service import PreviewService, is_stale


class TrackService:
    def playable_preview(self, db: Session, *, viewer: AppUser, track_id: int, deezer: DeezerService) -> str | None:
        """The preview of a track this person may look at. It may wait for Deezer."""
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
        if not playlist:
            return None
        track = db.get(Track, track_id)
        PreviewService().ensure_playable(db, source=(playlist.kind, playlist.deezer_id), tracks=(track,), deezer=deezer)
        return None if is_stale(track) else track.preview_url
