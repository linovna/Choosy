from fastapi import APIRouter, Depends, Path, Response
from sqlalchemy.orm import Session

from app.api.images import IMAGE_BODY, image_body, image_response
from app.core.dependencies import get_registered_user, limited
from app.core.limits import COVER
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.playlists import PlaylistPublic
from app.services.cover_service import CoverService

router = APIRouter()


@router.put(
    "/playlists/{playlist_id}/cover",
    response_model=PlaylistPublic,
    dependencies=[Depends(limited(COVER))],
    openapi_extra=IMAGE_BODY,
)
def upload_cover(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    # Before the body: a guest or a stranger sends nothing.
    current_user: AppUser = Depends(get_registered_user),
    content: bytes = Depends(image_body),
):
    """Replaces the cover by the image sent. Not for guests: the image is public, so someone must answer for it."""
    return CoverService().upload(db, user_id=current_user.user_id, playlist_id=playlist_id, content=content)


@router.get("/covers/{token}", response_class=Response, responses={200: {"content": {"image/webp": {}}}})
def get_cover(token: str = Path(..., max_length=64), db: Session = Depends(get_db)) -> Response:
    """Without a session: a page shows it as an image. The address, impossible to guess, is the only key."""
    return image_response(CoverService().read(db, token=token))
