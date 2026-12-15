from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.profiles import HiddenProfile, ProfileResponse
from app.services.profile_service import ProfileService

router = APIRouter()


@router.get("", response_model=ProfileResponse | HiddenProfile)
def get_profile(
    # In the query: a username can hold any character, even a slash.
    username: str = Query(..., min_length=1, max_length=50),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> ProfileResponse | HiddenProfile:
    return ProfileService().get_profile(db, viewer=current_user, username=username)
