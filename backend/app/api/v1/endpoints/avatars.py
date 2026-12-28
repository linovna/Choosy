from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.users import AvatarChoice, UserPublic
from app.services.avatar_service import AvatarService

router = APIRouter()


@router.put("/users/me/avatar", response_model=UserPublic)
def choose_avatar(
    payload: AvatarChoice,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> AppUser:
    return AvatarService().choose(db, user=current_user, design=payload.design)
