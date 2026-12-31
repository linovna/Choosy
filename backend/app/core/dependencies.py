from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.devices import country_of, device_of_app, device_of_site
from app.core.limits import Limit
from app.core.security import decode_access_token, is_current, is_old
from app.db.session import get_db
from app.models.app_user import AppUser
from app.services.activity_service import Coming
from app.services.auth_service import renewed
from app.services.rate_limit_service import RateLimitService, visitor_key
from app.services.user_service import UserService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


# Of an answer, with the token to use from now on.
NEW_TOKEN_HEADER = "X-New-Token"


def get_current_user(
    response: Response,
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
    # So that a session lasts as long as it is used, and ends by itself when it is not.
    if is_old(payload) and (new := renewed(db, user)):
        response.headers[NEW_TOKEN_HEADER] = new
    return user


def _bad_token() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_registered_user(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    """Guests disappear: they have no friends and share nothing."""
    if current_user.is_guest:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account to do this")
    return current_user


def get_admin(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    """To the others, these addresses do not exist."""
    if not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
    return current_user


def coming(
    x_vercel_ip_country: Annotated[str | None, Header(include_in_schema=False)] = None,
    x_app_version: Annotated[str | None, Header(include_in_schema=False)] = None,
    x_device_model: Annotated[str | None, Header(include_in_schema=False)] = None,
    user_agent: Annotated[str | None, Header(include_in_schema=False)] = None,
) -> Coming | None:
    """Where this request comes from, for the totals of the day. None for a robot."""
    # Written by Vercel. Elsewhere, anyone could write it.
    country = country_of(x_vercel_ip_country if get_settings().app_env == "production" else None)
    if x_app_version or x_device_model:
        return Coming(country, "app", device_of_app(x_device_model))
    device = device_of_site(user_agent)
    return None if device is None else Coming(country, "site", device)


def is_in_app(x_app_version: Annotated[str | None, Header(include_in_schema=False)] = None) -> bool:
    return x_app_version is not None


def visitor(request: Request) -> str:
    """Where a request comes from, hashed."""
    address = request.client.host if request.client else ""
    if get_settings().app_env == "production":
        # Written by Vercel, whatever the visitor sends. Elsewhere, anyone could write it.
        address = request.headers.get("x-real-ip", address)
    return visitor_key(address)


def limited(limit: Limit) -> Callable[..., None]:
    """Counts each request, and refuses those beyond the limit. Signed out too when nothing is counted by person."""

    def check(
        address: str = Depends(visitor), db: Session = Depends(get_db), user: AppUser = Depends(get_current_user)
    ) -> None:
        RateLimitService().count(db, limit, user=user, address=address)

    def check_signed_out(address: str = Depends(visitor), db: Session = Depends(get_db)) -> None:
        RateLimitService().count(db, limit, address=address)

    return check if limit.person else check_signed_out
