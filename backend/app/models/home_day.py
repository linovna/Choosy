from datetime import date
from typing import Any

from sqlalchemy import Date, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.db.base import Base

KEPT = JSON(none_as_null=True).with_variant(JSONB(none_as_null=True), "postgresql")


class HomeDay(Base):
    """What someone's home page chose for the day, so that it stays the same until the next one: `home_service`."""

    __tablename__ = "home_day"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_home_day_user"), primary_key=True
    )
    day: Mapped[date] = mapped_column(Date, nullable=False)
    # Without foreign keys: what is gone since is chosen again.
    duel: Mapped[dict[str, Any] | None] = mapped_column(KEPT, nullable=True)
    song: Mapped[dict[str, Any] | None] = mapped_column(KEPT, nullable=True)
