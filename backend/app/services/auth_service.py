from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.core.usernames import draw_username
from app.models.app_user import AppUser
from app.models.device import Device
from app.models.playlist import Playlist
from app.services import activity_service, figures_service

# Of a guest of the mobile app, since they last came: a phone is only theirs, and nobody expects an app to forget
# what they did.
PHONE_GUEST_TTL = timedelta(days=60)


def token_of(user: AppUser, *, expires_delta: timedelta | None = None) -> str:
    return create_access_token(subject=str(user.user_id), password_hash=user.password_hash, expires_delta=expires_delta)


def renewed(db: Session, user: AppUser) -> str | None:
    """A new token for the same session. None for a guest whose days are counted from their arrival."""
    if not user.is_guest:
        return token_of(user)
    if user.last_login_at is None:
        return None
    user.last_login_at = datetime.now(UTC)
    db.commit()
    return token_of(user, expires_delta=PHONE_GUEST_TTL)


class AuthService:
    def register_user(self, db: Session, *, email: str, password: str) -> str:
        """Creates the account and signs it in. Returns a token."""
        self.check_free(db, email=email)
        user = AppUser(
            username=draw_username(),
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
        figures_service.lock_rankings_of(db, user_id)
        user = db.get(AppUser, user_id, with_for_update=True, populate_existing=True)
        if not user or not user.is_guest:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not a guest account")
        self.check_free(db, email=email)
        user.username = draw_username()
        user.email = email
        user.password_hash = password_hash
        user.is_guest = False
        user.was_guest = True
        user.joined_on = activity_service.today()
        user.last_login_at = datetime.now(UTC)
        self._save(db, now_counted=user_id)
        return token_of(user)

    def change_password(self, db: Session, *, user: AppUser, current: str, new: str) -> str:
        """Every other session ends: their tokens are older than the new password. Returns a new token.
        The phones are no longer told anything either, until the app opens there again."""
        if user.is_guest or not verify_password(current, user.password_hash):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
        user.password_hash = get_password_hash(new)
        db.execute(delete(Device).where(Device.user_id == user.user_id))
        db.commit()
        return token_of(user)

    @staticmethod
    def check_free(db: Session, *, email: str) -> None:
        if db.scalar(select(AppUser.user_id).where(AppUser.email == email)):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

    @staticmethod
    def _save(db: Session, *, now_counted: int | None = None) -> None:
        """``now_counted``: whose rankings start to count for everyone."""
        try:
            if now_counted is not None:
                figures_service.recount(db, Playlist.user_id == now_counted)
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
