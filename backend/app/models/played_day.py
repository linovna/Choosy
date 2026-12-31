from datetime import date

from sqlalchemy import Date, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PlayedDay(Base):
    """The duels of someone on one of their days, for their goal and their streak: `daily_service`. Apart from
    `Activity`, whose days are those of universal time and make the figures of everyone."""

    __tablename__ = "played_day"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_played_day_user"), primary_key=True
    )
    # On the clock of the person, wherever they were when they answered.
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # Without those skipped or taken back.
    nb_duels: Mapped[int] = mapped_column(Integer, nullable=False)
