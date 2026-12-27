from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.tracks import TrackPreview
from app.services import activity_service
from app.services.deezer_service import DeezerService
from app.services.preview_service import DEEZER_TIMEOUT_SECONDS
from app.services.track_service import TrackService

router = APIRouter()


@router.get("/{track_id}/preview", response_model=TrackPreview)
def get_track_preview(
    track_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TrackPreview:
    """A preview URL that plays now, for a track the user may look at, in a playlist or in common ratings."""
    deezer = DeezerService(timeout=DEEZER_TIMEOUT_SECONDS)
    url = TrackService().playable_preview(db, viewer=current_user, track_id=track_id, deezer=deezer)
    if not url:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No preview for this track")
    return TrackPreview(preview_url=url)


@router.post(
    "/deezer/{kind}",
    status_code=status.HTTP_204_NO_CONTENT,
    # More is a machine, which would spoil the figure.
    dependencies=[Depends(limit_by_user("deezer", 60, seconds=60 * 60))],
)
def open_deezer(kind: Literal["album", "playlist", "track"], db: Session = Depends(get_db)) -> None:
    """The current user goes to Deezer to listen to something. Only counted: neither who nor what is kept."""
    activity_service.opened_deezer(db, kind=kind)
