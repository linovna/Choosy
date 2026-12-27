from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Report(Base):
    """What someone says is wrong with a person, for `moderation_service`. One for each pair: the latest."""

    __tablename__ = "report"
    __table_args__ = (
        CheckConstraint(
            "reason IN ('content', 'impersonation', 'harassment', 'spam', 'other')", name="chk_report_reason"
        ),
        Index("idx_report_reported_id", "reported_id"),
    )

    reporter_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_report_reporter"), primary_key=True
    )
    reported_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_report_reported"), primary_key=True
    )
    # "content": their name, their picture, or the title or the cover of a playlist.
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
