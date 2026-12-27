from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser


class Friendship(Base):
    """One row per pair of people, the lower id first; a request until it is accepted."""

    __tablename__ = "friendship"
    __table_args__ = (
        CheckConstraint("user_low_id < user_high_id", name="chk_friendship_order"),
        CheckConstraint("requested_by_id IN (user_low_id, user_high_id)", name="chk_friendship_requester"),
        Index("idx_friendship_user_high_id", "user_high_id"),
    )

    user_low_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_friendship_user_low"), primary_key=True
    )
    user_high_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_friendship_user_high"), primary_key=True
    )
    requested_by_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_friendship_requested_by"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Declined. The row stays, and still waits for the one who asked: they cannot ask, and tell, again and again.
    put_away_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Taken back by the one who asked. The row stays too: asking again brings it back without telling a second time.
    taken_back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user_low: Mapped[AppUser] = relationship(foreign_keys=[user_low_id])
    user_high: Mapped[AppUser] = relationship(foreign_keys=[user_high_id])

    def other(self, user_id: int) -> AppUser:
        return self.user_high if self.user_low_id == user_id else self.user_low
