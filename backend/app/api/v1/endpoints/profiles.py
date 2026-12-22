from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.playlists import Kind
from app.schemas.profiles import ComparisonResponse, HiddenProfile, ProfilePlaylist, ProfileResponse
from app.services.profile_service import ProfileService

router = APIRouter()


@router.get("", response_model=ProfileResponse | HiddenProfile)
def get_profile(
    code: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> ProfileResponse | HiddenProfile:
    return ProfileService().get_profile(db, viewer=current_user, code=code)


@router.get("/comparison", response_model=ComparisonResponse | None)
def compare_with_me(
    code: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> ComparisonResponse | None:
    """What brings us together and what sets us apart. Null without enough music ranked by both."""
    return ProfileService().compare(db, viewer=current_user, code=code)


@router.get("/playlists", response_model=list[ProfilePlaylist])
def list_profile_playlists(
    kind: Kind,
    code: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> list[ProfilePlaylist]:
    """All the albums or all the playlists of a profile, most ranked first."""
    return ProfileService().list_playlists(db, viewer=current_user, code=code, kind=kind)
