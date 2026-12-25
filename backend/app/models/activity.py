from datetime import date

from sqlalchemy import Date, ForeignKey, Index, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Activity(Base):
    """A day when someone came, and their duels of that day. Written by `activity_service`, read by the admin pages."""

    __tablename__ = "activity"
    __table_args__ = (Index("idx_activity_day", "day"),)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_activity_user"), primary_key=True
    )
    # In universal time: in France, a day ends at one or two in the morning, when people sleep.
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # Without those skipped or taken back. Zero for someone who only looked.
    nb_duels: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")


class PastDay(Base):
    """What people who left had done on a day: only totals, so that nobody is in it and yet the past stays the same.
    Guests are deleted after a day: without this, the admin pages would only know those of today."""

    __tablename__ = "past_day"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # Of the guests who arrived that day: all, those who played, those who created an account.
    guests: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    guests_playing: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    guests_joining: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Accounts created, then accounts that came.
    accounts: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    active: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # By everyone.
    duels: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Links to compare that were opened that day, then those of them that got an answer.
    links_opened: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    links_answered: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
