from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, lazyload, load_only

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.tracks import TrackPreview
from app.services.deezer_service import DeezerService
from app.services.playlist_service import counted_for_everyone, visible_to
from app.services.preview_service import DEEZER_TIMEOUT_SECONDS, PreviewService, is_stale

router = APIRouter()


@router.get("/{track_id}/preview", response_model=TrackPreview)
def get_track_preview(
    track_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TrackPreview:
    """A preview URL that plays now, for a track the user may look at, in a playlist or in common ratings."""
    playlist = db.scalar(
        select(Playlist)
        .join(PlaylistTrack, PlaylistTrack.playlist_id == Playlist.playlist_id)
        .where(
            PlaylistTrack.track_id == track_id,
            or_(visible_to(current_user), counted_for_everyone()),
            PlaylistTrack.hidden.is_(None),
        )
        # Enough to ask Deezer for it: the figures of the playlist would count all its duels.
        .options(load_only(Playlist.album_id, Playlist.deezer_playlist_id), lazyload(Playlist.album))
        .limit(1)
    )
    if playlist:
        track = db.get(Track, track_id)
        source = playlist.kind, playlist.deezer_id
        PreviewService().ensure_playable(
            db, source=source, tracks=(track,), deezer=DeezerService(timeout=DEEZER_TIMEOUT_SECONDS)
        )
        if track.preview_url and not is_stale(track):
            return TrackPreview(preview_url=track.preview_url)
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No preview for this track")
