"""The figures of the admin pages. They come from `activity`, one row for each person and day, and from `past_day` for
the people who left: never from the duels themselves, which are far more numerous."""

from __future__ import annotations

import os
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import ColumnElement, Integer, cast, func, select, text
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import InstrumentedAttribute

from app.core.config import get_settings
from app.core.devices import family_and_model
from app.models.activity import Activity, DeezerOpening, Origin, PastDay
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.friendship import Friendship
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.taste import TasteSpace
from app.schemas.admin import (
    Cohort,
    Day,
    DeezerDay,
    DeezerOpenings,
    DeviceFamily,
    Figure,
    Growth,
    Music,
    Origins,
    Overview,
    PeopleShare,
    PopularAlbum,
    System,
    TableSize,
)
from app.services.activity_service import today

WEEK = timedelta(days=7)
# Weeks of arrival whose people are followed.
COHORTS = 8
TOP_ALBUMS = 10
TABLES_SHOWN = 6

HAS_ACCOUNT = AppUser.is_guest.is_(False)


def start_of(day: date) -> datetime:
    return datetime.combine(day, time(), UTC)


def _days_after(db: Session, later: InstrumentedAttribute, earlier: InstrumentedAttribute) -> ColumnElement[int]:
    if db.get_bind().dialect.name == "sqlite":
        return cast(func.julianday(later) - func.julianday(earlier), Integer)
    return cast(later - earlier, Integer)


def came_back(db: Session) -> ColumnElement[bool]:
    """This account came another day within a week."""
    return (
        select(Activity.user_id)
        .where(
            Activity.user_id == AppUser.user_id,
            Activity.day > AppUser.joined_on,
            _days_after(db, Activity.day, AppUser.joined_on) <= WEEK.days,
        )
        .exists()
    )


def has_played() -> ColumnElement[bool]:
    return select(Activity.user_id).where(Activity.user_id == AppUser.user_id, Activity.nb_duels > 0).exists()


def _past(db: Session, column: InstrumentedAttribute, first: date, last: date) -> int:
    return db.scalar(select(func.coalesce(func.sum(column), 0)).where(PastDay.day.between(first, last)))


def _shares(counts: Counter[str]) -> list[PeopleShare]:
    """The largest first; then by name, to be the same each time."""
    return [PeopleShare(name=name, people=n) for name, n in sorted(counts.items(), key=lambda c: (-c[1], c[0]))]


class AdminService:
    def deezer(self, db: Session, *, days: int) -> DeezerOpenings:
        last = today()
        first = last - timedelta(days=days - 1)
        before = 0
        by_day: dict[date, dict[str, int]] = {first + timedelta(days=n): {} for n in range(days)}
        for day, kind, times in db.execute(
            select(DeezerOpening.day, DeezerOpening.kind, DeezerOpening.times).where(
                DeezerOpening.day >= first - timedelta(days=days)
            )
        ):
            if day < first:
                before += times
            elif day in by_day:
                by_day[day][kind] = times
        shown = [DeezerDay(day=day, **times) for day, times in by_day.items()]
        return DeezerOpenings(
            all=Figure(now=sum(d.album + d.playlist + d.track for d in shown), before=before), days=shown
        )

    def overview(self, db: Session, *, days: int) -> Overview:
        last = today()
        first = last - timedelta(days=days - 1)
        # The period before too, to compare.
        earliest = first - timedelta(days=days)
        by_day: dict[str, Counter[date]] = {"active": Counter(), "accounts": Counter(), "duels": Counter()}
        for day, active, duels in db.execute(
            select(Activity.day, func.count().filter(HAS_ACCOUNT), func.sum(Activity.nb_duels))
            .join(AppUser, AppUser.user_id == Activity.user_id)
            .where(Activity.day >= earliest)
            .group_by(Activity.day)
        ):
            by_day["active"][day] += active
            by_day["duels"][day] += duels
        for day, accounts in db.execute(
            select(AppUser.joined_on, func.count()).where(AppUser.joined_on >= earliest).group_by(AppUser.joined_on)
        ):
            by_day["accounts"][day] += accounts
        for past in db.scalars(select(PastDay).where(PastDay.day >= earliest)):
            for name, counts in by_day.items():
                counts[past.day] += getattr(past, name)

        def total(name: str) -> Figure:
            counts = by_day[name].items()
            return Figure(now=sum(n for d, n in counts if d >= first), before=sum(n for d, n in counts if d < first))

        return Overview(
            active=Figure(
                now=self._people_active(db, first, last),
                before=self._people_active(db, earliest, first - timedelta(days=1)),
            ),
            accounts=total("accounts"),
            duels=total("duels"),
            came_back=Figure(
                now=self._came_back(db, first - WEEK, last - WEEK),
                before=self._came_back(db, earliest - WEEK, first - WEEK - timedelta(days=1)),
            ),
            nb_accounts=db.scalar(select(func.count()).select_from(AppUser).where(HAS_ACCOUNT)),
            days=[
                Day(day=day, **{name: counts[day] for name, counts in by_day.items()})
                for day in (first + timedelta(days=n) for n in range(days))
            ],
        )

    @staticmethod
    def _people_active(db: Session, first: date, last: date) -> int:
        """Each once, however many days they came. Those who deleted their account since cannot be told apart: without
        them."""
        return db.scalar(
            select(func.count(Activity.user_id.distinct()))
            .join(AppUser, AppUser.user_id == Activity.user_id)
            .where(HAS_ACCOUNT, Activity.day.between(first, last))
        )

    @staticmethod
    def _came_back(db: Session, first: date, last: date) -> float | None:
        """Of the accounts created between these days, the share that came another day within a week."""
        people, back = db.execute(
            select(func.count(), func.count().filter(came_back(db))).where(AppUser.joined_on.between(first, last))
        ).one()
        return back / people if people else None

    def growth(self, db: Session, *, days: int) -> Growth:
        last = today()
        first = last - timedelta(days=days - 1)
        since = start_of(first)
        guests, playing, joining = db.execute(
            select(func.count(), func.count().filter(has_played()), func.count().filter(AppUser.was_guest)).where(
                AppUser.created_at >= since, AppUser.is_guest | AppUser.was_guest
            )
        ).one()
        opened, answered, by_link = db.execute(
            select(
                func.count(),
                func.count(InviteAnswer.answered_at),
                # Only those who came without an account gave a name.
                func.count().filter(InviteAnswer.name.is_not(None), HAS_ACCOUNT),
            )
            .select_from(InviteAnswer)
            .join(AppUser, AppUser.user_id == InviteAnswer.user_id)
            .where(InviteAnswer.started_at >= since)
        ).one()
        return Growth(
            guests=guests + _past(db, PastDay.guests, first, last),
            guests_playing=playing + _past(db, PastDay.guests_playing, first, last),
            guests_joining=joining + _past(db, PastDay.guests_joining, first, last),
            direct_accounts=db.scalar(
                select(func.count())
                .select_from(AppUser)
                .where(AppUser.joined_on >= first, HAS_ACCOUNT, AppUser.was_guest.is_(False))
            ),
            links_sent=db.scalar(select(func.count()).select_from(Invite).where(Invite.created_at >= since)),
            links_opened=opened + _past(db, PastDay.links_opened, first, last),
            links_answered=answered + _past(db, PastDay.links_answered, first, last),
            links_joining=by_link,
            friendships=db.scalar(select(func.count()).select_from(Friendship).where(Friendship.accepted_at >= since)),
            cohorts=self._cohorts(db),
        )

    @staticmethod
    def _cohorts(db: Session) -> list[Cohort]:
        """Those who joined in the same week, and how many of them came one week later, two weeks later…"""
        now = today()
        this_week = now - timedelta(days=now.weekday())
        first = this_week - COHORTS * WEEK
        joined: Counter[date] = Counter()
        for day, people in db.execute(
            select(AppUser.joined_on, func.count()).where(AppUser.joined_on >= first).group_by(AppUser.joined_on)
        ):
            joined[day - timedelta(days=day.weekday())] += people
        came: Counter[tuple[date, int]] = Counter()
        # Seven days from the day of each one, not weeks of the calendar: who joined on a Sunday has a first one too.
        weeks_later = cast(func.floor(_days_after(db, Activity.day, AppUser.joined_on) / 7.0), Integer)
        for day, later, people in db.execute(
            select(AppUser.joined_on, weeks_later, func.count(Activity.user_id.distinct()))
            .join(Activity, Activity.user_id == AppUser.user_id)
            .where(AppUser.joined_on >= first, Activity.day >= AppUser.joined_on)
            .group_by(AppUser.joined_on, weeks_later)
        ):
            came[day - timedelta(days=day.weekday()), later] += people
        cohorts = []
        for n in range(COHORTS):
            week = first + n * WEEK
            # Until those of the Sunday have had the whole of it.
            complete = ((now - (week + timedelta(days=6))).days) // 7 - 1
            if joined[week]:
                cohorts.append(
                    Cohort(week=week, people=joined[week], active=[came[week, k] for k in range(1, complete + 1)])
                )
        return cohorts

    def music(self, db: Session, *, days: int) -> Music:
        first = today() - timedelta(days=days - 1)
        since, before = start_of(first), start_of(first - timedelta(days=days))
        in_period, is_album = Playlist.created_at >= since, Playlist.album_id.is_not(None)
        is_finished = Playlist.placement_progress >= 1
        counts = db.execute(
            select(
                *(
                    func.count().filter(*which, period)
                    for which in ((is_album,), (~is_album,), (is_finished,))
                    for period in (in_period, ~in_period)
                )
            )
            .select_from(Playlist)
            .join(AppUser, AppUser.user_id == Playlist.user_id)
            # A guest gets albums without choosing them.
            .where(Playlist.created_at >= before, HAS_ACCOUNT, Playlist.nb_comparisons > 0)
        ).one()
        nb_new = func.count().label("nb_new")
        new = (
            select(Playlist.album_id, nb_new)
            .where(Playlist.is_counted, is_album, Playlist.created_at >= since)
            .group_by(Playlist.album_id)
            .order_by(nb_new.desc(), Playlist.album_id)
            .limit(TOP_ALBUMS)
            .subquery()
        )
        top = db.execute(
            select(Album, new.c.nb_new)
            .join(new, new.c.album_id == Album.album_id)
            .order_by(new.c.nb_new.desc(), Album.nb_people.desc(), Album.album_id)
        )
        figures = [Figure(now=counts[i], before=counts[i + 1]) for i in (0, 2, 4)]
        return Music(
            nb_albums=figures[0],
            nb_playlists=figures[1],
            nb_finished=figures[2],
            top=[
                PopularAlbum(
                    album_id=album.album_id,
                    title=album.title,
                    artist=album.artist,
                    cover_url=album.cover_med,
                    nb_new=n,
                    nb_people=album.nb_people,
                )
                for album, n in top
            ],
        )

    def origins(self, db: Session, *, days: int) -> Origins:
        first = today() - timedelta(days=days - 1)
        is_now = Origin.day >= first
        by_kind: dict[str, Counter[str]] = {"country": Counter(), "app": Counter(), "site": Counter()}
        before = 0
        for kind, name, in_period, people in db.execute(
            select(Origin.kind, Origin.name, is_now, func.sum(Origin.people))
            .where(Origin.day >= first - timedelta(days=days))
            .group_by(Origin.kind, Origin.name, is_now)
        ):
            if in_period:
                by_kind[kind][name] += people
            elif kind == "country":
                before += people
        families: dict[str, Counter[str]] = {}
        for device, people in (by_kind["app"] + by_kind["site"]).items():
            family, model = family_and_model(device)
            families.setdefault(family, Counter())[model] += people
        return Origins(
            people=Figure(now=by_kind["country"].total(), before=before),
            by_app=by_kind["app"].total(),
            by_site=by_kind["site"].total(),
            countries=_shares(by_kind["country"]),
            devices=[
                DeviceFamily(**family.model_dump(), models=_shares(families[family.name]))
                for family in _shares(Counter({name: models.total() for name, models in families.items()}))
            ],
        )

    def system(self, db: Session) -> System:
        settings = get_settings()
        size, tables = None, []
        if db.get_bind().dialect.name == "postgresql":
            size = db.scalar(text("SELECT pg_database_size(current_database())")) / 1024**2
            tables = db.execute(
                text("""
                    SELECT relname, pg_total_relation_size(oid) FROM pg_class
                    WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace
                    ORDER BY 2 DESC LIMIT :shown
                """),
                {"shown": TABLES_SHOWN},
            ).all()
        learned = db.execute(select(TasteSpace.learned_at, TasteSpace.nb_people)).first()
        duels = db.scalar(select(func.coalesce(func.sum(Activity.nb_duels), 0)))
        return System(
            version=settings.app_version,
            commit=(os.getenv("VERCEL_GIT_COMMIT_SHA") or "")[:7] or None,
            database_mb=size,
            database_limit_mb=settings.database_limit_mb,
            tables=[TableSize(name=name, megabytes=bytes_ / 1024**2) for name, bytes_ in tables],
            tastes_learned_at=learned.learned_at if learned else None,
            tastes_people=learned.nb_people if learned else 0,
            nb_duels=duels + db.scalar(select(func.coalesce(func.sum(PastDay.duels), 0))),
            nb_guests=db.scalar(select(func.count()).select_from(AppUser).where(AppUser.is_guest)),
        )
