from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.safety import BlockRequest, ReportRequest
from app.schemas.social import UserSummary
from app.services.safety_service import SafetyService

router = APIRouter()

limit_reports = limit_by_user("report", 10)


@router.get("/blocks", response_model=list[UserSummary])
def list_blocked(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> list[UserSummary]:
    return SafetyService().blocked(db, user_id=current_user.user_id)


@router.post("/blocks", status_code=status.HTTP_204_NO_CONTENT)
def block(
    payload: BlockRequest, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> None:
    """Ends the friendship too. The other person is not told."""
    SafetyService().block(db, user_id=current_user.user_id, code=payload.code)


@router.delete("/blocks/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def unblock(
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> None:
    SafetyService().unblock(db, user_id=current_user.user_id, other_id=user_id)


@router.post("/reports", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(limit_reports)])
def report(
    payload: ReportRequest, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> None:
    """Read by the people who run Choosy. The other person is not told."""
    SafetyService().report(
        db,
        user_id=current_user.user_id,
        code=payload.code,
        reason=payload.reason,
        details=payload.details or None,
    )
