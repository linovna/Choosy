from datetime import date

from sqlalchemy import Boolean, Date, ForeignKey, Index, Integer, String, false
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
    # The app was opened, which counted this person in `Origin`. A duel may come first: an app stays open for days.
    has_come: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())


class Origin(Base):
    """How many people came on a day from a country, or with a device: totals only, which name nobody. The two are never
    crossed: a rare phone in a rare country would be someone. Each person counts once a day, with the first device
    they opened: counting the others would mean remembering who has which."""

    __tablename__ = "origin"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # "country", then either "app" or "site", for the device.
    kind: Mapped[str] = mapped_column(String(8), primary_key=True)
    # A code of two letters; for a device, what `app/core/devices.py` made of what it said. Empty: not known.
    name: Mapped[str] = mapped_column(String(40), primary_key=True)
    people: Mapped[int] = mapped_column(Integer, nullable=False)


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


class DeezerOpening(Base):
    """How many times Deezer was opened from here on a day, to listen. Totals only: neither who nor what."""

    __tablename__ = "deezer_opening"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # "album", "playlist" or "track".
    kind: Mapped[str] = mapped_column(String(8), primary_key=True)
    times: Mapped[int] = mapped_column(Integer, nullable=False)
