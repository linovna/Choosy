from fastapi import APIRouter, Depends, Path, Response
from sqlalchemy.orm import Session

from app.api.images import IMAGE_BODY, image_body, image_response
from app.core.dependencies import get_registered_user, limited
from app.core.limits import PHOTO
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.users import AvatarChoice, UserPublic
from app.services.avatar_service import AvatarService

router = APIRouter()


@router.put(
    "/users/me/photo",
    response_model=UserPublic,
    dependencies=[Depends(limited(PHOTO))],
    openapi_extra=IMAGE_BODY,
)
def upload_photo(
    db: Session = Depends(get_db),
    # Before the body: a guest or a stranger sends nothing.
    current_user: AppUser = Depends(get_registered_user),
    content: bytes = Depends(image_body),
) -> AppUser:
    """Replaces the photo by the image sent."""
    return AvatarService().upload(db, user=current_user, content=content)


@router.put("/users/me/avatar", response_model=UserPublic)
def choose_avatar(
    payload: AvatarChoice,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> AppUser:
    """Shows a drawing. The photo, if there is one, is deleted."""
    return AvatarService().choose(db, user=current_user, design=payload.design)


@router.get("/photos/{token}", response_class=Response, responses={200: {"content": {"image/webp": {}}}})
def get_photo(token: str = Path(..., max_length=64), db: Session = Depends(get_db)) -> Response:
    """Without a session: a page shows it as an image. The address, impossible to guess, is the only key."""
    return image_response(AvatarService().read(db, token=token))
