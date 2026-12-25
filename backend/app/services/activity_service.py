"""Who came and played, day by day, for the admin pages: `admin_service`. One small row for each person and day, so that
nobody has to read all the duels to count them."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Sequence
from datetime import UTC, date, datetime

from sqlalchemy import select
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.models.activity import Activity, PastDay
from app.models.app_user import AppUser
from app.models.invite_answer import InviteAnswer


def today() -> date:
    return datetime.now(UTC).date()


def day_of(moment: datetime) -> date:
    return (moment.astimezone(UTC) if moment.tzinfo else moment).date()


def _insert(db: Session, model: type) -> sqlite.Insert | postgresql.Insert:
    return (sqlite if db.get_bind().dialect.name == "sqlite" else postgresql).insert(model)


def came(db: Session, *, user_id: int) -> None:
    """At each opening of the app. The first one of the day writes. Commits."""
    db.execute(_insert(db, Activity).values(user_id=user_id, day=today(), nb_duels=0).on_conflict_do_nothing())
    db.commit()


def played(db: Session, *, user_id: int, duels: int = 1, day: date | None = None) -> None:
    """``duels``: negative when some are taken back. In the transaction of the duel, which commits."""
    if not duels:
        return
    row = _insert(db, Activity).values(user_id=user_id, day=day or today(), nb_duels=max(duels, 0))
    changed = Activity.nb_duels + duels
    db.execute(
        row.on_conflict_do_update(index_elements=[Activity.user_id, Activity.day], set_={"nb_duels": changed}),
        execution_options={"synchronize_session": False},
    )


def leaving(db: Session, user_ids: Sequence[int]) -> None:
    """Before they are deleted: adds what they did to the totals of each day, which keep nothing of them."""
    days: defaultdict[date, Counter[str]] = defaultdict(Counter)
    arrived = {}
    guests = set()
    for person in db.execute(
        select(AppUser.user_id, AppUser.is_guest, AppUser.was_guest, AppUser.created_at, AppUser.joined_on).where(
            AppUser.user_id.in_(user_ids)
        )
    ).all():
        if person.is_guest:
            guests.add(person.user_id)
        elif person.joined_on:
            days[person.joined_on]["accounts"] += 1
        if person.is_guest or person.was_guest:
            arrival = days[day_of(person.created_at)]
            arrival["guests"] += 1
            arrival["guests_joining"] += person.was_guest
            arrived[person.user_id] = day_of(person.created_at)
    played_once = set()
    for user_id, day, nb_duels in db.execute(
        select(Activity.user_id, Activity.day, Activity.nb_duels).where(Activity.user_id.in_(user_ids))
    ):
        days[day]["active"] += user_id not in guests
        days[day]["duels"] += nb_duels
        if nb_duels:
            played_once.add(user_id)
    for user_id, day in arrived.items():
        days[day]["guests_playing"] += user_id in played_once
    for started_at, answered_at in db.execute(
        select(InviteAnswer.started_at, InviteAnswer.answered_at).where(InviteAnswer.user_id.in_(user_ids))
    ):
        days[day_of(started_at)]["links_opened"] += 1
        days[day_of(started_at)]["links_answered"] += answered_at is not None
    # In order: two cleanups at once would otherwise wait for each other.
    for day in sorted(days):
        totals = {name: n for name, n in days[day].items() if n}
        if totals:
            db.execute(
                _insert(db, PastDay)
                .values(day=day, **totals)
                .on_conflict_do_update(
                    index_elements=[PastDay.day],
                    set_={name: getattr(PastDay, name) + n for name, n in totals.items()},
                ),
                execution_options={"synchronize_session": False},
            )
