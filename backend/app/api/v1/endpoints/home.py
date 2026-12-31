from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limited
from app.core.limits import HOME, HOME_DAILY, WEEKS
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.featured import FeaturedMusic
from app.schemas.home import DailyPublic, HomeToday
from app.services import daily_service
from app.services.featured_service import FeaturedService, get_ready
from app.services.home_service import HomeService

router = APIRouter()


@router.get("/today", response_model=HomeToday, dependencies=[Depends(limited(HOME)), Depends(get_ready)])
def get_today(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> HomeToday:
    """What is chosen once a day, the same until the next one, and a group in which people play. Deezer is not asked."""
    return HomeService().today(db, viewer=current_user)


@router.get("/daily", response_model=DailyPublic, dependencies=[Depends(limited(HOME_DAILY))])
def get_daily(
    day: date | None = Query(None, description="Today, on the clock of the person"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> DailyPublic:
    """The goal of the day and the days in a row, guests included."""
    return daily_service.daily(db, user_id=current_user.user_id, day=day)


@router.get("/weeks", response_model=list[FeaturedMusic], dependencies=[Depends(limited(WEEKS)), Depends(get_ready)])
def get_weeks(db: Session = Depends(get_db)) -> list[FeaturedMusic]:
    """The album of the week, those of the next weeks and that of the last one. Signed out too: the widget shows it."""
    return FeaturedService().weeks(db)
