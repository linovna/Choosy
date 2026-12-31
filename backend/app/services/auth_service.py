from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.language import Said
from app.core.security import create_access_token, get_password_hash, verify_password
from app.core.usernames import draw_username
from app.models.app_user import AppUser
from app.models.apple_account import AppleAccount
from app.models.device import Device
from app.models.playlist import Playlist
from app.services import activity_service, figures_service
from app.services.friend_service import FriendService

# Of a guest of the mobile app, since they last came: a phone is only theirs, and nobody expects an app to forget
# what they did.
PHONE_GUEST_TTL = timedelta(days=60)

# To whoever types its address, on the site above all, which has no button of Apple.
OPENS_WITH_APPLE = Said(
    "You made this account with Apple: it opens in the iPhone app, with the Apple button. "
    "To sign in here too, choose a password there, in the settings."
)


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


def signed_in(db: Session, user: AppUser) -> None:
    user.last_login_at = datetime.now(UTC)
    # Signing in does not edit the account: keep the date of the last change.
    user.updated_at = AppUser.updated_at
    db.commit()


class AuthService:
    def register_user(self, db: Session, *, email: str, password: str) -> str:
        """Creates the account and signs it in. Returns a token."""
        return token_of(self.open_account(db, email=email, password_hash=get_password_hash(password)))

    def convert_guest(self, db: Session, *, user_id: int, email: str, password: str) -> str:
        """The same account, with its playlists and duels, under a real identity. Returns a new token."""
        password_hash = get_password_hash(password)
        return token_of(self.open_account(db, email=email, password_hash=password_hash, guest_id=user_id))

    def open_account(
        self,
        db: Session,
        *,
        email: str,
        password_hash: str,
        guest_id: int | None = None,
        apple_sub: str | None = None,
    ) -> AppUser:
        """A new account, or that of this guest from now on, already signed in."""
        if guest_id is None:
            self.check_free(db, email=email)
            user = AppUser(is_active=True)
            db.add(user)
        else:
            # Read again and locked: the guest may have been converted or deleted in the meantime.
            figures_service.lock_rankings_of(db, guest_id)
            user = db.get(AppUser, guest_id, with_for_update=True, populate_existing=True)
            if not user or not user.is_guest:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not a guest account")
            self.check_free(db, email=email)
            user.is_guest = False
            user.was_guest = True
            user.joined_on = activity_service.today()
        user.username = draw_username()
        user.email = email
        user.password_hash = password_hash
        user.last_login_at = datetime.now(UTC)
        self._save(db, now_counted=guest_id, user=user, apple_sub=apple_sub)
        if guest_id is not None:
            FriendService().befriend_by_links(db, user_id=guest_id)
        return user

    def change_password(self, db: Session, *, user: AppUser, new: str) -> str:
        """Once the person is `confirmed`. Every other session ends: their tokens are older than the new password.
        Returns a new token. The phones are no longer told anything either, until the app opens there again."""
        user.password_hash = get_password_hash(new)
        db.execute(delete(Device).where(Device.user_id == user.user_id))
        db.commit()
        return token_of(user)

    @staticmethod
    def check_free(db: Session, *, email: str) -> None:
        if db.scalar(select(AppUser.user_id).where(AppUser.email == email)):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

    @staticmethod
    def _save(db: Session, *, now_counted: int | None, user: AppUser, apple_sub: str | None) -> None:
        """``now_counted``: whose rankings start to count for everyone."""
        try:
            if apple_sub is not None:
                db.flush()
                db.add(AppleAccount(sub=apple_sub, user_id=user.user_id))
            if now_counted is not None:
                figures_service.recount(db, Playlist.user_id == now_counted)
            db.commit()
        except IntegrityError as exc:
            # Taken by someone else since the check.
            db.rollback()
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use") from exc

    def authenticate(self, db: Session, *, email: str, password: str) -> AppUser:
        user = db.scalar(select(AppUser).where(AppUser.email == email))
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not user.is_guest and not user.has_password:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=OPENS_WITH_APPLE)
        if not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )

        signed_in(db, user)
        return user
