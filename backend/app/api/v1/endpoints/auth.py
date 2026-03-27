from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.users import UserPublic
from app.services.auth_service import AuthService

router = APIRouter()


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AppUser:
    return AuthService().register_user(
        db,
        username=payload.username.strip(),
        email=str(payload.email),
        password=payload.password,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    token = AuthService().authenticate_and_issue_token(db, email=str(payload.email), password=payload.password)
    return TokenResponse(access_token=token)


@router.post("/logout")
def logout() -> dict:
    # JWT is stateless; frontend should forget the token.
    return {"ok": True}


@router.get("/me", response_model=UserPublic)
def me(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    return current_user
