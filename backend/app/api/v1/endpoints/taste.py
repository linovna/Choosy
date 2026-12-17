from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.taste import TasteMapPublic
from app.services.taste_space_service import TasteSpaceService

router = APIRouter()


@router.get("/map", response_model=TasteMapPublic)
def get_taste_map(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> TasteMapPublic:
    """The tastes of everyone on a map, and where the current user is."""
    return TasteSpaceService().map(db, viewer=current_user)
