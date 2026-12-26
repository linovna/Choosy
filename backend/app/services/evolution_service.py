"""Each figure of the admin pages, day by day. What a figure counts is said in `AdminService`."""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from datetime import date, timedelta

from sqlalchemy import ColumnElement, Date, Select, cast, func, literal_column, select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import InstrumentedAttribute

from app.models.activity import Activity, Origin, PastDay
from app.models.app_user import AppUser
from app.models.friendship import Friendship
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.schemas.admin import DayFigure, FigureName
from app.services.activity_service import today
from app.services.admin_service import HAS_ACCOUNT, WEEK, came_back, has_played, start_of

DAY = timedelta(days=1)
Counts = Counter[date]


class EvolutionService:
    def of(self, db: Session, *, figure: FigureName, days: int) -> list[DayFigure]:
        last = today()
        first = last - timedelta(days=days - 1)
        period = [first + n * DAY for n in range(days)]
        if figure == "came_back":
            values = self._came_back(db, period)
        elif figure == "all_duels":
            by_day = _duels(db, date.min)
            total = sum(n for day, n in by_day.items() if day < first)
            values = {day: (total := total + by_day[day]) for day in period}
        else:
            by_day = _COUNTED[figure](db, first)
            values = {day: by_day[day] for day in period}
        return [DayFigure(day=day, value=values[day]) for day in period]

    @staticmethod
    def _came_back(db: Session, period: list[date]) -> dict[date, float | None]:
        """The accounts of one day are too few to give a share: those of seven days together, whose week is over."""
        joined, back = Counter(), Counter()
        for day, people, again in db.execute(
            select(AppUser.joined_on, func.count(), func.count().filter(came_back(db)))
            .where(AppUser.joined_on.between(period[0] - 2 * WEEK, period[-1] - WEEK))
            .group_by(AppUser.joined_on)
        ):
            joined[day], back[day] = people, again
        shares = {}
        for day in period:
            week = [day - WEEK - n * DAY for n in range(WEEK.days)]
            people = sum(joined[d] for d in week)
            shares[day] = sum(back[d] for d in week) / people if people else None
        return shares


def _in_utc(db: Session, moment: InstrumentedAttribute) -> ColumnElement:
    if db.get_bind().dialect.name == "sqlite":
        return func.date(moment)
    # Written in the query: as a parameter, PostgreSQL would not see that it groups by what it selects.
    return cast(func.timezone(literal_column("'UTC'"), moment), Date)


def _read(db: Session, query: Select) -> Counts:
    """Rows of a day and a count. SQLite gives as text the day of a moment."""
    return Counter({date.fromisoformat(d) if isinstance(d, str) else d: n for d, n in db.execute(query) if d and n})


def _created(
    moment: InstrumentedAttribute, *which: ColumnElement[bool], past: InstrumentedAttribute | None = None
) -> Callable[[Session, date], Counts]:
    """Counts what has this moment, by its day. ``past``: the same for the people who left."""

    def count(db: Session, first: date) -> Counts:
        day = _in_utc(db, moment)
        query = select(day, func.count()).select_from(moment.class_).where(moment >= start_of(first), *which)
        if moment.class_ in (InviteAnswer, Playlist):
            query = query.join(AppUser, AppUser.user_id == moment.class_.user_id)
        return _read(db, query.group_by(day)) + (_past(db, past, first) if past is not None else Counter())

    return count


def _past(db: Session, column: InstrumentedAttribute, first: date) -> Counts:
    return _read(db, select(PastDay.day, column).where(PastDay.day >= first))


def _joined(*which: ColumnElement[bool]) -> Select:
    return select(AppUser.joined_on, func.count()).where(*which).group_by(AppUser.joined_on)


def _active(db: Session, first: date) -> Counts:
    query = select(Activity.day, func.count()).join(AppUser, AppUser.user_id == Activity.user_id)
    return _read(db, query.where(Activity.day >= first, HAS_ACCOUNT).group_by(Activity.day)) + _past(
        db, PastDay.active, first
    )


def _duels(db: Session, first: date) -> Counts:
    query = select(Activity.day, func.sum(Activity.nb_duels)).where(Activity.day >= first).group_by(Activity.day)
    return _read(db, query) + _past(db, PastDay.duels, first)


def _visits(*kinds: str) -> Callable[[Session, date], Counts]:
    return lambda db, first: _read(
        db,
        select(Origin.day, func.sum(Origin.people))
        .where(Origin.day >= first, Origin.kind.in_(kinds))
        .group_by(Origin.day),
    )


_WAS_GUEST = AppUser.is_guest | AppUser.was_guest
_IS_RANKED = HAS_ACCOUNT, Playlist.nb_comparisons > 0

_COUNTED: dict[str, Callable[[Session, date], Counts]] = {
    "active": _active,
    "accounts": lambda db, first: _read(db, _joined(AppUser.joined_on >= first)) + _past(db, PastDay.accounts, first),
    "duels": _duels,
    "guests": _created(AppUser.created_at, _WAS_GUEST, past=PastDay.guests),
    "guests_playing": _created(AppUser.created_at, _WAS_GUEST, has_played(), past=PastDay.guests_playing),
    "guests_joining": _created(AppUser.created_at, AppUser.was_guest, past=PastDay.guests_joining),
    "direct_accounts": lambda db, first: _read(
        db, _joined(AppUser.joined_on >= first, HAS_ACCOUNT, AppUser.was_guest.is_(False))
    ),
    "links_sent": _created(Invite.created_at),
    "links_opened": _created(InviteAnswer.started_at, past=PastDay.links_opened),
    # By the day they were opened, so that they are a part of those.
    "links_answered": _created(
        InviteAnswer.started_at, InviteAnswer.answered_at.is_not(None), past=PastDay.links_answered
    ),
    "links_joining": _created(InviteAnswer.started_at, InviteAnswer.name.is_not(None), HAS_ACCOUNT),
    "friendships": _created(Friendship.accepted_at),
    "nb_albums": _created(Playlist.created_at, *_IS_RANKED, Playlist.album_id.is_not(None)),
    "nb_playlists": _created(Playlist.created_at, *_IS_RANKED, Playlist.album_id.is_(None)),
    "nb_finished": _created(Playlist.created_at, *_IS_RANKED, Playlist.placement_progress >= 1),
    "visits": _visits("country"),
    "by_app": _visits("app"),
    "by_site": _visits("site"),
}
