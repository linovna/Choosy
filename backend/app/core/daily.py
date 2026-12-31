"""The goal of the day and the days in a row: docs/ranking-rules.md#the-goal-of-the-day. Pure functions, without
database access."""

from collections.abc import Collection
from dataclasses import dataclass
from datetime import date, timedelta

DAY = timedelta(days=1)
# About two minutes: half of what comes before a pause in a long playlist.
GOAL = 10
# A day missed is forgiven when none of the days before it was, this far back: one a week.
REST_EVERY = 7
# Answers given without the network count for their own day, as long as they come before that.
LATEST = 7
WEEK = 7


@dataclass(frozen=True)
class Streak:
    # Days when the goal was reached, up to today or yesterday. Those forgiven are not counted.
    days: int
    longest: int
    # The missed days that did not end it.
    rests: frozenset[date]
    # One more missed day would be forgiven.
    has_rest: bool


def own_day(said: date | None, today: date) -> date:
    """The day on the clock of the person, as their device says it. ``today``: in universal time, taken when the device
    says nothing, or something that no clock on Earth can show."""
    if said is None or not today - LATEST * DAY <= said <= today + DAY:
        return today
    return said


def streak_of(reached: Collection[date], today: date) -> Streak:
    """``reached``: the days when the goal was, in any order. Today is not over: it can only add to the streak."""
    days, longest, last = 0, 0, None
    rests: set[date] = set()

    def is_kept(until: date) -> bool:
        """Whether the streak goes on until the day before that one. Notes the day that it forgives."""
        missed = (until - last).days - 1 if last else 1
        if missed == 1 and last and all((last + DAY - rest).days >= REST_EVERY for rest in rests):
            rests.add(last + DAY)
            return True
        return missed == 0

    for day in sorted({day for day in reached if day <= today}):
        if not is_kept(day):
            days = 0
            rests.clear()
        days, last = days + 1, day
        longest = max(longest, days)
    if last != today and not is_kept(today):
        days = 0
        rests.clear()
    # The day that could be missed: today, or tomorrow once today is reached.
    following = today + DAY if last == today else today
    has_rest = days > 0 and all((following - rest).days >= REST_EVERY for rest in rests)
    return Streak(days, longest, frozenset(rests), has_rest)
