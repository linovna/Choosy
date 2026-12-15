from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.app_user import AppUser


class AuthService:
    def register_user(self, db: Session, *, username: str, email: str, password: str) -> AppUser:
        existing_username = db.scalar(select(AppUser).where(AppUser.username == username))
        if existing_username:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already in use")

        existing_email = db.scalar(select(AppUser).where(AppUser.email == email))
        if existing_email:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

        user = AppUser(
            username=username,
            email=email,
            password_hash=get_password_hash(password),
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    def convert_guest(self, db: Session, *, user: AppUser, username: str, email: str, password: str) -> str:
        """The same account, with its playlists and duels, under a real identity. Returns a new token."""
        if not user.is_guest:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not a guest account")
        user.username = username
        user.email = email
        user.password_hash = get_password_hash(password)
        user.is_guest = False
        user.last_login_at = datetime.now(UTC)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Username or email already in use"
            ) from exc
        return create_access_token(subject=str(user.user_id))

    def authenticate_and_issue_token(self, db: Session, *, email: str, password: str) -> str:
        user = db.scalar(select(AppUser).where(AppUser.email == email))
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )

        user.last_login_at = datetime.now(UTC)
        # Signing in does not edit the account: keep the date of the last change.
        user.updated_at = AppUser.updated_at
        db.commit()

        return create_access_token(subject=str(user.user_id))
