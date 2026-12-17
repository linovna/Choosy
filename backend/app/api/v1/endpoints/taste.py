from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.taste import TasteDots, TasteMapPublic
from app.services.taste_space_service import LEVELS, TasteSpaceService

router = APIRouter()


@router.get("/map", response_model=TasteMapPublic)
def get_taste_map(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> TasteMapPublic:
    """The tastes of everyone on a map, and where the current user is."""
    return TasteSpaceService().map(db, viewer=current_user)


@router.get("/map/dots", response_model=TasteDots)
def get_taste_dots(
    version: int,
    level: Annotated[int, Query(ge=0, lt=LEVELS)],
    column: Annotated[int, Query(ge=0, lt=2**LEVELS)],
    row: Annotated[int, Query(ge=0, lt=2**LEVELS)],
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> TasteDots:
    """The people of one square of the map, from its lowest x and y: 2^level squares on each side."""
    return TasteSpaceService().dots(db, viewer=current_user, version=version, level=level, column=column, row=row)
