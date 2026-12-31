from fastapi import APIRouter, BackgroundTasks, Depends, Path, status
from sqlalchemy.orm import Session

from app.core.dependencies import coming, get_current_user, get_registered_user, limited
from app.core.limits import DEEZER_PROFILE, PASSWORD
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.auth import TokenResponse
from app.schemas.deezer_profile import DeezerProfileChoice, DeezerProfilePublic
from app.schemas.devices import DeviceRequest
from app.schemas.users import AccountDeleteRequest, PasswordChangeRequest, Socials, UserPublic, UserUpdateRequest
from app.services import activity_service
from app.services.apple_service import AppleService
from app.services.auth_service import AuthService
from app.services.deezer_profile_service import DeezerProfileService
from app.services.deezer_service import ImportDeezer
from app.services.push_service import PushService
from app.services.rate_limit_service import RateLimitService
from app.services.user_service import UserService

router = APIRouter()

limit_passwords = limited(PASSWORD)
limit_deezer_profile = limited(DEEZER_PROFILE)


@router.get("/me", response_model=UserPublic)
def get_me(
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
    coming: activity_service.Coming | None = Depends(coming),
) -> UserPublic:
    """Asked for each time the app opens, which counts as a visit of the day."""
    # Before the visit is saved, after which the account would be read again.
    me = UserPublic.model_validate(current_user)
    activity_service.came(db, user_id=me.user_id, coming=coming)
    return me


@router.patch("/me", response_model=UserPublic)
def update_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> AppUser:
    if payload.current_password is not None:
        RateLimitService().count(db, PASSWORD, user=current_user)
    return UserService().update_me(
        db,
        user=current_user,
        username=payload.username,
        email=str(payload.email) if payload.email else None,
        current_password=payload.current_password,
        is_suggested=payload.is_suggested,
        visibility=payload.visibility,
        open_hours=payload.open_hours,
        socials=payload.model_dump(include=set(Socials.model_fields)),
    )


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(limit_passwords)])
def delete_me(
    payload: AccountDeleteRequest,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> None:
    UserService.confirm(db, user=current_user, password=payload.current_password, apple=payload.apple)
    tokens = UserService().delete_me(db, user=current_user)
    if tokens or payload.apple:
        background.add_task(AppleService.forget, tokens, payload.apple.code if payload.apple else None)


@router.post("/me/password", response_model=TokenResponse, dependencies=[Depends(limit_passwords)])
def change_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TokenResponse:
    """Signs out everywhere else. Here, the new token replaces the one in use."""
    UserService.confirm(db, user=current_user, password=payload.current_password, apple=payload.apple)
    return TokenResponse(access_token=AuthService().change_password(db, user=current_user, new=payload.new_password))


@router.put("/me/devices", status_code=status.HTTP_204_NO_CONTENT)
def remember_device(
    payload: DeviceRequest, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> None:
    """This phone agrees to be told what others did. Sent at each opening: Apple changes its address now and then."""
    PushService().remember(db, user_id=current_user.user_id, **payload.model_dump())


@router.delete("/me/devices/{token}", status_code=status.HTTP_204_NO_CONTENT)
def forget_device(
    token: str = Path(..., max_length=200),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> None:
    """Before signing out there."""
    PushService().forget(db, user_id=current_user.user_id, token=token)


@router.get("/me/deezer-profile", response_model=DeezerProfilePublic, dependencies=[Depends(limit_deezer_profile)])
def get_deezer_profile(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> DeezerProfilePublic:
    """What can be imported from it, as it is now on Deezer."""
    return DeezerProfileService().get(db, user=current_user, deezer=ImportDeezer(db))


@router.put("/me/deezer-profile", response_model=DeezerProfilePublic, dependencies=[Depends(limit_deezer_profile)])
def choose_deezer_profile(
    payload: DeezerProfileChoice, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> DeezerProfilePublic:
    """Remembers it for the next imports. Any public one will do: nothing says whose it is."""
    return DeezerProfileService().choose(db, user=current_user, deezer_id=payload.deezer_id, deezer=ImportDeezer(db))


@router.delete("/me/deezer-profile", status_code=status.HTTP_204_NO_CONTENT)
def forget_deezer_profile(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> None:
    DeezerProfileService().forget(db, user=current_user)
