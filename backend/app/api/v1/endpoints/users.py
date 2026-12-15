from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.users import UserPublic, UserUpdateRequest
from app.services.user_service import UserService

router = APIRouter()


@router.get("/me", response_model=UserPublic)
def get_me(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    return current_user


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> AppUser:
    return UserService().update_me(
        db,
        user=current_user,
        username=payload.username,
        email=str(payload.email) if payload.email else None,
        is_suggested=payload.is_suggested,
        is_private=payload.is_private,
    )
