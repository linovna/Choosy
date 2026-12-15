from fastapi import APIRouter, Depends, HTTPException, Path, status

from app.core.dependencies import get_current_user
from app.schemas.tracks import TrackPreview
from app.services.deezer_service import DeezerService

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("/{track_id}/preview", response_model=TrackPreview)
def get_track_preview(track_id: int = Path(..., gt=0)) -> TrackPreview:
    """A preview URL that plays now: the one saved at import is signed and expires."""
    url = DeezerService().get_track_details(track_id).preview_url
    if not url:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No preview for this track")
    return TrackPreview(preview_url=url)
