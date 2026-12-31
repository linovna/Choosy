"""The mix: duels drawn from everything someone ranks. Here, only which ranking the next one comes from; its two tracks
are then chosen as in any duel of that ranking. The rules are in docs/ranking-rules.md."""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from statistics import median
from typing import Literal, get_args

from fastapi import HTTPException, status
from sqlalchemy import func, select, true
from sqlalchemy.orm import Session

from app.core.ranking import (
    DUELS_BEFORE_PAUSE,
    MIX_FORGOTTEN_VISITS,
    MIX_NEW_CHANCE,
    MIX_SAME_ARTIST,
    MIX_VARIETY,
    RECORDS,
    SESSION_GAP,
    record_of,
)
from app.models.album import Album
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.services.access import accessible_to, played_by

MixKind = Literal["classic", "records", "forgotten", "new"]

# A mix of one ranking is not a mix.
MIN_SOURCES = 2
# With fewer rankings under way, those never started count as the others.
FEW_SOURCES = 4
# The higher, the more a mix keeps to the first of its kind.
ACCENT = 3
# Duels left before a record that count for half of the most.
NEAR = 15
# How often someone comes, in days: read from the last days they played, and this until they have come twice.
USUAL_GAP = 5
LAST_VISITS = 20
# A ranking is one of a kind of mix from this score on, 0 to 1: a record that one mix may win, about 30 duels, and what
# is new until its songs have played one each. Higher, many had nothing but the first mix for their first month.
STANDS_OUT: dict[MixKind, float] = {"classic": 0.0, "records": 1 / 3, "forgotten": 0.5, "new": 0.01}
# Whatever their rhythm, a ranking is not forgotten sooner, nor later, in days.
SOONEST, LATEST = 5, 60
# The covers of a mix.
SHOWN = 4
# How many duels a ranking waits before it fully counts again.
WAIT = 4
# Nobody plays this long without a break: only bounds the query.
SESSION_MAX_AGE = timedelta(days=1)


@dataclass(frozen=True)
class Source:
    """A ranking that the mix can draw from."""

    playlist_id: int
    nb_tracks: int
    # Of an album only.
    artist: str | None = None
    nb_rounds: int = 0
    record_progress: float = 0.0
    # What follows leaves out the session under way: what one plays does not change the mix it comes from.
    nb_duels: int = 0
    # Since the last duel. None without any.
    idle_days: float | None = None
    # Days without a duel after which it is half forgotten: `patience_of`.
    patience: float = MIX_FORGOTTEN_VISITS * USUAL_GAP
    added_days: float = 0.0

    @property
    def duels_left(self) -> float | None:
        """About how many before its next record, as the apps say it (`duelsLeft`); None with the last one."""
        until = min((rounds for rounds in RECORDS.values() if rounds > self.nb_rounds), default=None)
        if until is None:
            return None
        since = RECORDS.get(record_of(self.nb_rounds) or "", 0)
        missing = (1 - self.record_progress) * (until - since) * self.nb_tracks
        return (missing + min(missing, self.nb_tracks / 3)) / 2

    @property
    def near(self) -> float:
        """How close a record is, 0 to 1."""
        left = self.duels_left
        return 0.0 if left is None else 1 / (1 + left / NEAR)

    @property
    def novelty(self) -> float:
        """1 without a duel, 0 once its songs have played one each on average."""
        return max(0.0, 1 - 2 * self.nb_duels / self.nb_tracks)

    @property
    def absence(self) -> float:
        """How long it has been left alone, for someone who comes as often as this person, 0 to 1."""
        return self.idle_days / (self.idle_days + self.patience) if self.idle_days else 0.0

    def score(self, kind: MixKind) -> float:
        """How much it is one of this kind, 0 to 1. What is new is neither close to a record nor forgotten."""
        if kind == "records":
            return self.near * (1 - self.novelty)
        if kind == "forgotten":
            return self.absence * (1 - self.novelty)
        if kind == "new":
            return self.novelty
        # Comfort: what one plays these days, up to twice as much close to a record. Before its first duel, halfway.
        return (0.5 if self.idle_days is None else 1 - self.absence) * (1 + self.near) / 2

    def is_one_of(self, kind: MixKind) -> bool:
        # Hardly begun, then left for long: it is forgotten.
        return self.score(kind) >= STANDS_OUT[kind] and not (kind == "new" and self.is_one_of("forgotten"))

    def worth(self, kind: MixKind) -> float:
        """What a duel there brings to this mix, whatever was just played."""
        worth = self.score(kind) ** ACCENT
        # What was just added is what one wants to discover.
        return worth * (1 + self.patience / (self.patience + self.added_days)) if kind == "new" else worth

    @property
    def dose(self) -> int:
        """Duels in a row that do not tire yet, about those of the dose of the ranking alone."""
        return min(self.nb_tracks, self.nb_tracks * (self.nb_tracks - 1) // 2, DUELS_BEFORE_PAUSE)


def patience_of(days: Sequence[date]) -> float:
    """The days that someone takes to forget a ranking, from the last ones they played: `MIX_FORGOTTEN_VISITS` of their
    usual visits. A long break does not change what is usual."""
    ordered = sorted(days)
    gaps = [(later - day).days for day, later in zip(ordered, ordered[1:], strict=False)]
    return min(LATEST, max(SOONEST, MIX_FORGOTTEN_VISITS * (median(gaps) if gaps else USUAL_GAP)))


def music_of(sources: Sequence[Source], kind: MixKind) -> list[Source]:
    """What a mix draws from, the first of its kind first. Empty when there is not enough to mix."""
    pool = [s for s in sources if s.is_one_of(kind)]
    return sorted(pool, key=lambda s: (-s.worth(kind), s.playlist_id)) if len(pool) >= MIN_SOURCES else []


def available_kinds(sources: Sequence[Source]) -> list[MixKind]:
    """The classic one always, the others when there is enough to mix. With nothing but new music, the classic one says
    it all."""
    is_all_new = len(music_of(sources, "new")) == len(sources)
    return [
        kind
        for kind in get_args(MixKind)
        if kind == "classic" or (music_of(sources, kind) and not (kind == "new" and is_all_new))
    ]


def choose_source(
    sources: Sequence[Source], played: Sequence[int], kind: MixKind = "classic", rng: random.Random | None = None
) -> Source:
    """Where the next duel comes from. ``played``: the ranking of each duel of the session, oldest first.

    Drawn at random, with better chances for the most useful ones, so that nobody can guess what comes next. The more
    rankings the session has met, the more it goes back to them: a few that move, rather than thirty with one duel.
    """
    rng = rng or random.Random()
    pool = music_of(sources, kind) or _closest_to(sources, kind)
    met = [s for s in pool if s.playlist_id in played]
    others = [s for s in pool if s not in met]
    if kind == "classic" and sum(s.idle_days is not None for s in others) + len(met) >= FEW_SOURCES:
        opens_new = any(s.idle_days is None for s in others) and rng.random() < MIX_NEW_CHANCE
        others = [s for s in others if (s.idle_days is None) == opens_new]
    opens = rng.random() < MIX_VARIETY / (MIX_VARIETY + len(met))

    # Another one may have to do; then one heard enough, rather than nothing at all.
    for is_tired in (True, False):
        for group in (others, met) if opens else (met, others):
            weights = [s.worth(kind) * _variety(s, sources, played, is_tired=is_tired) for s in group]
            if any(weights):
                return rng.choices(group, weights)[0]
    return rng.choice([s for s in pool if s.playlist_id not in played[-1:]] or pool)


def _closest_to(sources: Sequence[Source], kind: MixKind) -> Sequence[Source]:
    """For a mix under way that has nothing left, such as one of records once they are won: what comes next."""
    closest = sorted((s for s in sources if s.score(kind) > 0), key=lambda s: -s.score(kind))[:FEW_SOURCES]
    return closest if len(closest) >= MIN_SOURCES else sources


def _variety(source: Source, sources: Sequence[Source], played: Sequence[int], *, is_tired: bool) -> float:
    """Never twice in a row, seldom the same artist, and not too soon after the last time."""
    if not played:
        return 1.0
    if played[-1] == source.playlist_id:
        return 0.0
    factor = 1.0
    previous = next((s.artist for s in sources if s.playlist_id == played[-1]), None)
    if source.artist and source.artist == previous:
        factor *= MIX_SAME_ARTIST
    times = Counter(played)[source.playlist_id]
    if times:
        since = played[::-1].index(source.playlist_id)
        factor *= min(1.0, since / WAIT)
        if is_tired:
            factor *= max(0.0, 1 - times / source.dose)
    return factor


@dataclass(frozen=True)
class Mix:
    """What someone can be asked now."""

    sources: list[Source]
    played: list[int]

    @property
    def kinds(self) -> list[MixKind]:
        return available_kinds(self.sources)

    @property
    def shown(self) -> dict[MixKind, list[int]]:
        """The mixes to offer, each with the rankings that say best what it is."""
        music = {kind: music_of(self.sources, kind)[:SHOWN] for kind in self.kinds}
        return {kind: [s.playlist_id for s in first] for kind, first in music.items() if first}

    def choose(self, kind: MixKind, *, after: Sequence[int] = ()) -> Source:
        """``after``: the rankings of the duels on the device, not answered yet. The next one can be found meanwhile.
        `409` without anything to rank."""
        if not self.sources:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Import an album to start a mix")
        return choose_source(self.sources, [*self.played, *after], kind)


class MixService:
    @staticmethod
    def load(db: Session, *, user_id: int) -> Mix:
        now = datetime.now(UTC)
        recent = db.execute(
            select(Comparison.playlist_id, Comparison.created_at, Comparison.comparison_id, Comparison.result)
            .where(played_by(user_id), Comparison.created_at > now - SESSION_MAX_AGE)
            .order_by(Comparison.created_at.desc(), Comparison.comparison_id.desc())
        )
        played: list[int] = []
        # Those that the figures of the rankings have: all but the skipped ones.
        counted: Counter[int] = Counter()
        later, first_id = now, None
        for playlist_id, created_at, comparison_id, result in recent:
            if later - _aware(created_at) > SESSION_GAP:
                break
            played.append(playlist_id)
            counted[playlist_id] += result != "S"
            later, first_id = _aware(created_at), comparison_id

        is_before = played_by(user_id), true() if first_id is None else Comparison.comparison_id < first_id
        day = func.date(Comparison.created_at)
        visits = db.scalars(select(day).where(*is_before).distinct().order_by(day.desc()).limit(LAST_VISITS))
        patience = patience_of([d if isinstance(d, date) else date.fromisoformat(d) for d in visits])

        before = (
            select(Comparison.playlist_id, func.max(Comparison.created_at).label("last_at"))
            .where(*is_before)
            .group_by(Comparison.playlist_id)
            .subquery()
        )
        rows = db.execute(
            select(
                Playlist.playlist_id,
                Playlist.nb_tracks,
                Album.artist,
                Playlist.nb_rounds,
                Playlist.record_progress,
                Playlist.nb_comparisons,
                Playlist.created_at,
                before.c.last_at,
            )
            .outerjoin(Album, Album.album_id == Playlist.album_id)
            .outerjoin(before, before.c.playlist_id == Playlist.playlist_id)
            .where(accessible_to(user_id), Playlist.is_archived.is_(False), Playlist.nb_tracks >= 2)
        )

        def days_since(moment: datetime) -> float:
            return max(0.0, (now - _aware(moment)) / timedelta(days=1))

        sources = [
            Source(
                playlist_id=row.playlist_id,
                nb_tracks=row.nb_tracks,
                artist=row.artist,
                nb_rounds=row.nb_rounds,
                record_progress=row.record_progress,
                nb_duels=max(0, row.nb_comparisons - counted[row.playlist_id]),
                idle_days=days_since(row.last_at) if row.last_at else None,
                patience=patience,
                added_days=days_since(row.created_at),
            )
            for row in rows
        ]
        return Mix(sources, played[::-1])


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)  # SQLite, in the tests
