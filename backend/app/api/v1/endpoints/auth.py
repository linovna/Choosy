from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user, limit_by_visitor
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.auth import DemoSample, DemoStatus, LoginRequest, RegisterRequest, TokenResponse
from app.schemas.users import UserPublic
from app.services.auth_service import AuthService
from app.services.demo_service import DemoDeezer, DemoService

router = APIRouter()


# Each of these costs a password hash, and some an account: not as many times as one likes. Generous, since a
# whole campus can share one address.
limit_sign_in = Depends(limit_by_visitor("sign-in", 20))
limit_new_account = Depends(limit_by_visitor("new-account", 20))


@router.post(
    "/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[limit_new_account]
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Create an account, and sign it in."""
    token = AuthService().register_user(
        db, username=payload.username, email=str(payload.email).lower(), password=payload.password
    )
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse, dependencies=[limit_sign_in])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    token = AuthService().authenticate_and_issue_token(db, email=str(payload.email).lower(), password=payload.password)
    return TokenResponse(access_token=token)


@router.get("/demo", response_model=DemoStatus)
def demo_status() -> DemoStatus:
    """Whether the sign-in page should offer the demo."""
    return DemoStatus(enabled=get_settings().demo_enabled)


@router.get("/demo/sample", response_model=DemoSample)
def demo_sample() -> DemoSample:
    """Songs of the first demo album, shown on the landing page."""
    return DemoService().sample(deezer=DemoDeezer())


@router.post(
    "/demo", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[limit_new_account]
)
def demo(db: Session = Depends(get_db)) -> TokenResponse:
    """Create a temporary guest account holding a sample playlist, and sign it in."""
    return TokenResponse(access_token=DemoService().create_guest(db, deezer=DemoDeezer()))


@router.post("/convert", response_model=TokenResponse, dependencies=[limit_new_account])
def convert(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TokenResponse:
    """Turn the signed-in guest into a real account, which keeps its playlists and rankings."""
    token = AuthService().convert_guest(
        db,
        user_id=current_user.user_id,
        username=payload.username,
        email=str(payload.email).lower(),
        password=payload.password,
    )
    return TokenResponse(access_token=token)


@router.post("/logout")
def logout() -> dict:
    # JWT is stateless; frontend should forget the token.
    return {"ok": True}


@router.get("/me", response_model=UserPublic)
def me(current_user: AppUser = Depends(get_current_user)) -> AppUser:
    return current_user
