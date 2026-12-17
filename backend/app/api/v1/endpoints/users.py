from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.auth import TokenResponse
from app.schemas.users import AccountDeleteRequest, PasswordChangeRequest, UserPublic, UserUpdateRequest
from app.services.auth_service import AuthService
from app.services.user_service import UserService

router = APIRouter()

# What tells whether a password is right.
limit_passwords = limit_by_user("password", 20)


@router.get("/me", response_model=UserPublic)
def get_me(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    return current_user


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> AppUser:
    if payload.current_password is not None:
        limit_passwords(db, current_user)
    return UserService().update_me(
        db,
        user=current_user,
        username=payload.username,
        email=str(payload.email) if payload.email else None,
        current_password=payload.current_password,
        is_suggested=payload.is_suggested,
        visibility=payload.visibility,
    )


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(limit_passwords)])
def delete_me(
    payload: AccountDeleteRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> None:
    UserService().delete_me(db, user=current_user, current_password=payload.current_password)


@router.post("/me/password", response_model=TokenResponse, dependencies=[Depends(limit_passwords)])
def change_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TokenResponse:
    """Signs out everywhere else. Here, the new token replaces the one in use."""
    token = AuthService().change_password(
        db, user=current_user, current=payload.current_password, new=payload.new_password
    )
    return TokenResponse(access_token=token)
