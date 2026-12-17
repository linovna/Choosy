from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.core.usernames import draw_username
from app.models.app_user import AppUser, has_username


def token_of(user: AppUser, *, expires_delta: timedelta | None = None) -> str:
    return create_access_token(subject=str(user.user_id), password_hash=user.password_hash, expires_delta=expires_delta)


def new_username(db: Session) -> str:
    """A free name, until the person chooses one."""
    for attempt in range(20):
        username = draw_username(numbered=attempt >= 5)
        if not db.scalar(select(AppUser.user_id).where(has_username(username))):
            break
    return username


class AuthService:
    def register_user(self, db: Session, *, email: str, password: str) -> str:
        """Creates the account and signs it in. Returns a token."""
        self.check_free(db, email=email)
        user = AppUser(
            username=new_username(db),
            email=email,
            password_hash=get_password_hash(password),
            is_active=True,
            last_login_at=datetime.now(UTC),
        )
        db.add(user)
        self._save(db)
        return token_of(user)

    def convert_guest(self, db: Session, *, user_id: int, email: str, password: str) -> str:
        """The same account, with its playlists and duels, under a real identity. Returns a new token."""
        password_hash = get_password_hash(password)
        # Read again and locked: the guest may have been converted or deleted in the meantime.
        user = db.get(AppUser, user_id, with_for_update=True, populate_existing=True)
        if not user or not user.is_guest:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not a guest account")
        self.check_free(db, email=email)
        user.username = new_username(db)
        user.email = email
        user.password_hash = password_hash
        user.is_guest = False
        user.last_login_at = datetime.now(UTC)
        self._save(db)
        return token_of(user)

    def change_password(self, db: Session, *, user: AppUser, current: str, new: str) -> str:
        """Every other session ends: their tokens are older than the new password. Returns a new token."""
        if user.is_guest or not verify_password(current, user.password_hash):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
        user.password_hash = get_password_hash(new)
        db.commit()
        return token_of(user)

    @staticmethod
    def check_free(db: Session, *, email: str) -> None:
        if db.scalar(select(AppUser.user_id).where(AppUser.email == email)):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

    @staticmethod
    def _save(db: Session) -> None:
        try:
            db.commit()
        except IntegrityError as exc:
            # Taken by someone else since the check.
            db.rollback()
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use") from exc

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

        return token_of(user)
