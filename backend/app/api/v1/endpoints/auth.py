from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user, limit_by_visitor
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.auth import (
    AppleEntered,
    AppleSignInRequest,
    DemoStatus,
    EmailCheck,
    LoginRequest,
    RegisterRequest,
    TestSignInRequest,
    TokenResponse,
)
from app.services.apple_service import AppleService
from app.services.apple_sign_in_service import AppleSignInService
from app.services.auth_service import AuthService, token_of
from app.services.demo_service import DemoDeezer, DemoService
from app.services.dev_account_service import DevAccountService
from app.services.guest_service import GuestService

router = APIRouter()


# Each of these costs a password hash, and some an account: not as many times as one likes. Generous, since a
# whole campus can share one address.
limit_sign_in = Depends(limit_by_visitor("sign-in", 20))
limit_new_account = Depends(limit_by_visitor("new-account", 20))
# Tells who has an account: limited against lists of addresses. Above new accounts, since people correct their typos.
limit_email_check = Depends(limit_by_visitor("email-check", 30))


@router.post("/email-check", status_code=status.HTTP_204_NO_CONTENT, dependencies=[limit_email_check])
def check_email(payload: EmailCheck, db: Session = Depends(get_db)) -> None:
    """Whether an account can be created with this address, before a password is asked. 409 if it has one already."""
    AuthService().check_free(db, email=payload.email)


@router.post(
    "/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[limit_new_account]
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Create an account, and sign it in."""
    return TokenResponse(access_token=AuthService().register_user(db, email=payload.email, password=payload.password))


@router.post("/login", response_model=TokenResponse, dependencies=[limit_sign_in])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """With what they did before as a guest, if they were one: see `GuestService`."""
    return _entered(db, AuthService().authenticate(db, email=payload.email, password=payload.password), payload.guest)


def _entered(db: Session, user: AppUser, guest: str | None) -> TokenResponse:
    # Before the guest comes along: whatever happens then, one is signed in.
    user_id, token = user.user_id, token_of(user)
    return TokenResponse(access_token=token, guest_came_along=GuestService().bring(db, token=guest, user_id=user_id))


@router.post("/apple", response_model=AppleEntered, dependencies=[limit_sign_in])
def sign_in_with_apple(
    payload: AppleSignInRequest, background: BackgroundTasks, db: Session = Depends(get_db)
) -> AppleEntered:
    """
    Sign in, or create an account, with what Apple gave to the phone. 409 when the address already has an account: the
    same again with its password links both, for good.
    """
    entered = AppleSignInService().enter(db, proof=payload, password=payload.password, guest=payload.guest)
    background.add_task(AppleService().keep_token, db, proof=payload)
    return AppleEntered(
        access_token=token_of(entered.user), guest_came_along=entered.guest_came_along, is_new=entered.is_new
    )


@router.get("/demo", response_model=DemoStatus)
def demo_status() -> DemoStatus:
    """Whether the sign-in page should offer the demo, and the test accounts."""
    return DemoStatus(enabled=get_settings().demo_enabled, test_accounts=DevAccountService.names())


@router.post(
    "/demo", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[limit_new_account]
)
def demo(db: Session = Depends(get_db)) -> TokenResponse:
    """Create a temporary guest account holding a sample playlist, and sign it in."""
    return TokenResponse(access_token=DemoService().create_guest(db, deezer=DemoDeezer()))


@router.post(
    "/guest", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[limit_new_account]
)
def guest(db: Session = Depends(get_db)) -> TokenResponse:
    """Create an empty guest account for the mobile app, kept as long as they come back, and sign it in."""
    return TokenResponse(access_token=DemoService().create_phone_guest(db))


@router.post("/test-login", response_model=TokenResponse)
def test_login(payload: TestSignInRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Sign in to a test account, without a password. In test mode only: 404 otherwise."""
    return _entered(db, DevAccountService().sign_in(db, username=payload.username, deezer=DemoDeezer()), payload.guest)


@router.post("/convert", response_model=TokenResponse, dependencies=[limit_new_account])
def convert(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TokenResponse:
    """Turn the signed-in guest into a real account, which keeps its playlists and rankings."""
    token = AuthService().convert_guest(
        db, user_id=current_user.user_id, email=payload.email, password=payload.password
    )
    return TokenResponse(access_token=token)
