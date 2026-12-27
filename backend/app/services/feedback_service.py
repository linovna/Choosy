"""What people write to those who run Choosy. The rules are in docs/social-rules.md."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, joinedload

from app.models.app_user import AppUser
from app.models.feedback import Feedback
from app.schemas.feedback import FeedbackKind, FeedbackPublic
from app.schemas.social import UserSummary

# More would not be read at once: those handled leave room to the others.
SHOWN = 100


class FeedbackService:
    def send(self, db: Session, *, user: AppUser, kind: FeedbackKind, words: str, app: str | None) -> None:
        db.add(Feedback(user_id=user.user_id, kind=kind, words=words, app=app))
        db.commit()

    def to_read(self, db: Session) -> list[FeedbackPublic]:
        """The latest first."""
        rows = db.scalars(
            select(Feedback)
            .options(joinedload(Feedback.user))
            .order_by(Feedback.created_at.desc(), Feedback.feedback_id.desc())
            .limit(SHOWN)
        )
        return [
            FeedbackPublic(
                feedback_id=f.feedback_id,
                kind=f.kind,
                words=f.words,
                app=f.app,
                author=UserSummary.model_validate(f.user) if f.user and not f.user.is_guest else None,
                created_at=f.created_at,
            )
            for f in rows
        ]

    def close(self, db: Session, *, feedback_id: int) -> None:
        """Handled: erases it. Harmless when someone else just did."""
        db.execute(delete(Feedback).where(Feedback.feedback_id == feedback_id))
        db.commit()
