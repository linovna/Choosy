from typing import Annotated

from fastapi import APIRouter, Depends, Header, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limited
from app.core.limits import FEEDBACK
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.feedback import FeedbackRequest
from app.services.feedback_service import FeedbackService

router = APIRouter()


@router.post("/feedback", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(limited(FEEDBACK))])
def send_feedback(
    payload: FeedbackRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
    x_app_version: Annotated[str | None, Header(include_in_schema=False)] = None,
    x_device_model: Annotated[str | None, Header(include_in_schema=False)] = None,
) -> None:
    """An idea, or something that does not work, read by the people who run Choosy."""
    app = ", ".join(part[:40] for part in (x_app_version, x_device_model) if part)
    FeedbackService().send(db, user=current_user, kind=payload.kind, words=payload.words, app=app or None)
