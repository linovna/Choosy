from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser


class Feedback(Base):
    """What someone wrote to those who run Choosy, until they have read it."""

    __tablename__ = "feedback"
    __table_args__ = (
        CheckConstraint("kind IN ('idea', 'problem')", name="chk_feedback_kind"),
        Index("idx_feedback_user_id", "user_id"),
    )

    feedback_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # None once the guest who wrote it is gone, which is often before it is read. That of an account goes with it.
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="SET NULL", name="fk_feedback_user"), nullable=True
    )
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    words: Mapped[str] = mapped_column(Text, nullable=False)
    # Its version and the model of the phone, to find what is wrong. None from the site.
    app: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    user: Mapped[AppUser | None] = relationship()
