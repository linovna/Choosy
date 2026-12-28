"""Who came and played, day by day, for the admin pages: `admin_service`. One small row for each person and day, so that
nobody has to read all the duels to count them."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Sequence
from datetime import UTC, date, datetime
from typing import Literal, NamedTuple

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.language import Said
from app.core.limits import MOST_DUELS_A_DAY
from app.models.activity import Activity, DeezerOpening, Origin, PastDay
from app.models.app_user import AppUser
from app.models.invite_answer import InviteAnswer


def today() -> date:
    return datetime.now(UTC).date()


def day_of(moment: datetime) -> date:
    return (moment.astimezone(UTC) if moment.tzinfo else moment).date()


def _insert(db: Session, model: type) -> sqlite.Insert | postgresql.Insert:
    return (sqlite if db.get_bind().dialect.name == "sqlite" else postgresql).insert(model)


class Coming(NamedTuple):
    """From where, and with what: what `app/core/devices.py` keeps of it."""

    country: str
    by: Literal["app", "site"]
    device: str


def came(db: Session, *, user_id: int, coming: Coming | None) -> None:
    """At each opening of the app. The first one of the day writes. ``coming``: None for a robot. Commits."""
    day = today()
    is_first = db.scalar(
        _insert(db, Activity)
        .values(user_id=user_id, day=day, nb_duels=0, has_come=True)
        .on_conflict_do_update(
            index_elements=[Activity.user_id, Activity.day],
            set_={"has_come": True},
            where=Activity.has_come.is_(False),
        )
        .returning(Activity.user_id),
        execution_options={"synchronize_session": False},
    )
    if is_first and coming:
        # Everyone writes on the same rows, but once a day, always in this order, and what follows is the commit.
        rows = [("country", coming.country), (coming.by, coming.device)]
        db.execute(
            _insert(db, Origin)
            .values([{"day": day, "kind": kind, "name": name, "people": 1} for kind, name in rows])
            .on_conflict_do_update(
                index_elements=[Origin.day, Origin.kind, Origin.name], set_={"people": Origin.people + 1}
            ),
            execution_options={"synchronize_session": False},
        )
    db.commit()


def played(db: Session, *, user_id: int, duels: int = 1, day: date | None = None) -> int:
    """``duels``: negative when some are taken back. In the transaction of the duel, which commits. Gives how many
    there are that day, 0 when nothing changes."""
    if not duels:
        return 0
    row = _insert(db, Activity).values(user_id=user_id, day=day or today(), nb_duels=max(duels, 0))
    changed = Activity.nb_duels + duels
    return db.scalar(
        row.on_conflict_do_update(
            index_elements=[Activity.user_id, Activity.day], set_={"nb_duels": changed}
        ).returning(Activity.nb_duels),
        execution_options={"synchronize_session": False},
    )


def answered(db: Session, *, user_id: int, duels: int) -> None:
    """As `played`, for an answer that someone just gave. Refused beyond what a day can hold: it is a machine."""
    if played(db, user_id=user_id, duels=duels) > MOST_DUELS_A_DAY and duels > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=Said("You played {n} duels today. Come back tomorrow", n=MOST_DUELS_A_DAY),
        )


def opened_deezer(db: Session, *, kind: str) -> None:
    """Someone goes to Deezer to listen to an album, a playlist or a track. Commits."""
    db.execute(
        _insert(db, DeezerOpening)
        .values(day=today(), kind=kind, times=1)
        .on_conflict_do_update(
            index_elements=[DeezerOpening.day, DeezerOpening.kind], set_={"times": DeezerOpening.times + 1}
        ),
        execution_options={"synchronize_session": False},
    )
    db.commit()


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
