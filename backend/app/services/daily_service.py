"""The goal of the day and the days in a row of someone. The rule is in `app/core/daily.py`."""

from __future__ import annotations

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.daily import DAY, GOAL, WEEK, own_day, streak_of
from app.models.played_day import PlayedDay
from app.schemas.home import DailyPublic, DayPlayed
from app.services import activity_service


def count(db: Session, *, user_id: int, duels: int, day: date | None) -> None:
    """``duels``: negative when some are taken back. ``day``: as the device said it. The caller commits."""
    today = activity_service.today()
    own = own_day(day, today)
    # Taken back from a day too old to be given anything: not from today instead.
    if not duels or (duels < 0 and day and own != day):
        return
    row = activity_service.insert(db, PlayedDay).values(user_id=user_id, day=own, nb_duels=max(duels, 0))
    db.execute(
        row.on_conflict_do_update(
            index_elements=[PlayedDay.user_id, PlayedDay.day], set_={"nb_duels": PlayedDay.nb_duels + duels}
        ),
        execution_options={"synchronize_session": False},
    )


def give(db: Session, *, guest_id: int, user_id: int) -> None:
    """The days of a guest join those of the account they had. The caller commits."""
    for day, duels in db.execute(select(PlayedDay.day, PlayedDay.nb_duels).where(PlayedDay.user_id == guest_id)).all():
        row = activity_service.insert(db, PlayedDay).values(user_id=user_id, day=day, nb_duels=duels)
        db.execute(
            row.on_conflict_do_update(
                index_elements=[PlayedDay.user_id, PlayedDay.day], set_={"nb_duels": PlayedDay.nb_duels + duels}
            ),
            execution_options={"synchronize_session": False},
        )


def daily(db: Session, *, user_id: int, day: date | None) -> DailyPublic:
    """``day``: today, on the clock of the person."""
    today = own_day(day, activity_service.today())
    rows = db.execute(select(PlayedDay.day, PlayedDay.nb_duels).where(PlayedDay.user_id == user_id))
    duels = {row.day: row.nb_duels for row in rows}
    streak = streak_of([day for day, n in duels.items() if n >= GOAL], today)
    week = [today - n * DAY for n in reversed(range(WEEK))]
    return DailyPublic(
        day=today,
        goal=GOAL,
        duels=max(0, duels.get(today, 0)),
        streak=streak.days,
        longest=streak.longest,
        has_rest=streak.has_rest,
        week=[
            DayPlayed(day=day, is_reached=duels.get(day, 0) >= GOAL, is_forgiven=day in streak.rests) for day in week
        ],
    )
