from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limited
from app.core.limits import OPENED_DEEZER, PREVIEW
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.tracks import TrackPreview, TrackRelease
from app.services import activity_service
from app.services.deezer_service import DeezerService
from app.services.preview_service import DEEZER_TIMEOUT_SECONDS
from app.services.track_service import TrackService

router = APIRouter()


@router.get("/{track_id}/preview", response_model=TrackPreview, dependencies=[Depends(limited(PREVIEW))])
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


@router.get("/{track_id}/release", response_model=TrackRelease, dependencies=[Depends(limited(PREVIEW))])
def get_track_release(
    track_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TrackRelease:
    """When its album came out, for a track of a playlist that does not say it."""
    deezer = DeezerService(timeout=DEEZER_TIMEOUT_SECONDS)
    return TrackRelease(
        release_date=TrackService().release_date(db, viewer=current_user, track_id=track_id, deezer=deezer)
    )


@router.post(
    "/deezer/{kind}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(limited(OPENED_DEEZER))],
)
def open_deezer(kind: Literal["album", "playlist", "track"], db: Session = Depends(get_db)) -> None:
    """The current user goes to Deezer to listen to something. Only counted: neither who nor what is kept."""
    activity_service.opened_deezer(db, kind=kind)
