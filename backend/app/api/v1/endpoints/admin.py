"""For the people who run Choosy only: `ADMIN_EMAILS`."""

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from pydantic import StringConstraints
from sqlalchemy.orm import Session

from app.core.dependencies import get_admin
from app.db.session import get_db
from app.schemas.admin import (
    DayFigure,
    DeezerOpenings,
    FigureName,
    Growth,
    Music,
    Origins,
    Overview,
    ReportedPerson,
    System,
    Visits,
)
from app.schemas.featured import ComingFeatured, FeaturedChoice, FeaturedMusic
from app.schemas.feedback import FeedbackPublic
from app.services.admin_service import AdminService
from app.services.deezer_service import DeezerService
from app.services.evolution_service import EvolutionService
from app.services.featured_choice import Kind
from app.services.featured_service import FeaturedService, prepare_now
from app.services.feedback_service import FeedbackService
from app.services.moderation_service import ModerationService
from app.services.visits_service import VisitsService

router = APIRouter(dependencies=[Depends(get_admin)])

Days = Annotated[Literal["7", "30", "90"], Query(description="The period, up to today")]


@router.get("/overview", response_model=Overview)
def overview(days: Days = "30", db: Session = Depends(get_db)) -> Overview:
    return AdminService().overview(db, days=int(days))


@router.get("/growth", response_model=Growth)
def growth(days: Days = "30", db: Session = Depends(get_db)) -> Growth:
    return AdminService().growth(db, days=int(days))


@router.get("/music", response_model=Music)
def music(days: Days = "30", db: Session = Depends(get_db)) -> Music:
    return AdminService().music(db, days=int(days))


@router.get("/deezer", response_model=DeezerOpenings)
def deezer(days: Days = "30", db: Session = Depends(get_db)) -> DeezerOpenings:
    """How many times people went from here to Deezer."""
    return AdminService().deezer(db, days=int(days))


@router.get("/visits", response_model=Visits)
def visits(days: Days = "30") -> Visits:
    """From Vercel, over the last 30 days at most. `502` when it does not answer."""
    return VisitsService().get(days=int(days))


@router.get("/origins", response_model=Origins)
def origins(days: Days = "30", db: Session = Depends(get_db)) -> Origins:
    """Countries and devices of those who opened the app or the site, as counted here."""
    return AdminService().origins(db, days=int(days))


@router.get("/evolution", response_model=list[DayFigure])
def evolution(figure: FigureName, days: Days = "30", db: Session = Depends(get_db)) -> list[DayFigure]:
    """One figure of these pages, day by day. "came_back": of the accounts of seven days, those that came again within
    the seven next ones. "all_duels": since the beginning, up to that day."""
    return EvolutionService().of(db, figure=figure, days=int(days))


@router.get("/system", response_model=System)
def system(db: Session = Depends(get_db)) -> System:
    return AdminService().system(db)


@router.get("/reports", response_model=list[ReportedPerson])
def reports(db: Session = Depends(get_db)) -> list[ReportedPerson]:
    return ModerationService().reported(db)


@router.delete("/reports/{code}", status_code=status.HTTP_204_NO_CONTENT)
def dismiss(code: str, db: Session = Depends(get_db)) -> None:
    ModerationService().dismiss(db, code=code)


@router.get("/feedback", response_model=list[FeedbackPublic])
def feedback(db: Session = Depends(get_db)) -> list[FeedbackPublic]:
    return FeedbackService().to_read(db)


@router.delete("/feedback/{feedback_id}", status_code=status.HTTP_204_NO_CONTENT)
def close_feedback(feedback_id: int, db: Session = Depends(get_db)) -> None:
    FeedbackService().close(db, feedback_id=feedback_id)


@router.put("/suspended/{code}", status_code=status.HTTP_204_NO_CONTENT)
def suspend(code: str, db: Session = Depends(get_db)) -> None:
    """They can no longer sign in, and nobody finds them any more."""
    ModerationService().set_active(db, code=code, is_active=False)


@router.delete("/suspended/{code}", status_code=status.HTTP_204_NO_CONTENT)
def restore(code: str, db: Session = Depends(get_db)) -> None:
    ModerationService().set_active(db, code=code, is_active=True)


@router.delete("/music/{kind}/{deezer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_music(kind: Literal["album", "playlist"], deezer_id: int, db: Session = Depends(get_db)) -> None:
    """For everyone, with all their rankings of it, by its id on Deezer."""
    ModerationService().delete_music(db, kind=kind, deezer_id=deezer_id)


@router.get("/featured/{kind}", response_model=list[ComingFeatured])
def featured(kind: Kind, db: Session = Depends(get_db)) -> list[ComingFeatured]:
    """What Home shows to everyone: the album of this week or the song of today, and the next ones."""
    return FeaturedService().coming(db, kind)


@router.get("/featured/{kind}/search", response_model=list[FeaturedMusic])
def search_featured(
    kind: Kind, q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100), Query()]
) -> list[FeaturedMusic]:
    return FeaturedService().search(kind=kind, text=q, deezer=DeezerService())


@router.put("/featured/{kind}/{day}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(prepare_now)])
def plan_featured(kind: Kind, day: date, payload: FeaturedChoice, db: Session = Depends(get_db)) -> None:
    """For an album, `day` is a Monday."""
    FeaturedService().plan(db, kind=kind, day=day, deezer_id=payload.deezer_id, deezer=DeezerService())


@router.delete("/featured/{kind}/{day}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(prepare_now)])
def leave_featured(kind: Kind, day: date, db: Session = Depends(get_db)) -> None:
    """No longer planned: it is chosen as the others are."""
    FeaturedService().leave(db, kind=kind, day=day)


@router.post("/featured/{kind}/{day}/draw", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(prepare_now)])
def draw_featured(kind: Kind, day: date, db: Session = Depends(get_db)) -> None:
    """Another one, chosen as the others are."""
    FeaturedService().draw_again(db, kind=kind, day=day)
