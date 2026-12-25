from collections.abc import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_access_token, is_current
from app.db.session import get_db
from app.models.app_user import AppUser
from app.services.rate_limit_service import RateLimitService, visitor_key
from app.services.user_service import UserService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> AppUser:
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise _bad_token() from exc
    user = UserService().get_user_by_id(db, user_id=user_id)
    if not is_current(payload, user.password_hash):
        raise _bad_token()
    return user


def _bad_token() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_registered_user(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    """Guests disappear after a day: they have no friends and share nothing."""
    if current_user.is_guest:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account to do this")
    return current_user


def get_admin(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    """To the others, these addresses do not exist."""
    if not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
    return current_user


def limit_by_visitor(action: str, limit: int, seconds: int = 60) -> Callable[..., None]:
    """For what anyone can ask: counted by address."""

    def check(request: Request, db: Session = Depends(get_db)) -> None:
        address = request.client.host if request.client else ""
        if get_settings().app_env == "production":
            # Written by Vercel, whatever the visitor sends. Elsewhere, anyone could write it.
            address = request.headers.get("x-real-ip", address)
        RateLimitService().hit(db, key=f"{action}:{visitor_key(address)}", limit=limit, seconds=seconds)

    return check


def limit_by_user(action: str, limit: int, seconds: int = 60) -> Callable[..., None]:
    def check(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> None:
        RateLimitService().hit(db, key=f"{action}:user:{current_user.user_id}", limit=limit, seconds=seconds)

    return check
