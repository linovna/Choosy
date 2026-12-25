"""The mix: duels drawn from everything someone ranks. Here, only which ranking the next one comes from; its two tracks
are then chosen as in any duel of that ranking. The rules are in docs/ranking-rules.md."""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal, get_args

from fastapi import HTTPException, status
from sqlalchemy import func, select, true
from sqlalchemy.orm import Session

from app.core.ranking import (
    DUELS_BEFORE_PAUSE,
    MIX_FORGOTTEN_DAYS,
    MIX_NEW_CHANCE,
    MIX_SAME_ARTIST,
    MIX_VARIETY,
    PLACEMENT_MATCH_THRESHOLD,
    RECORDS,
    SESSION_GAP,
)
from app.models.album import Album
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.services.playlist_service import accessible_to

MixKind = Literal["classic", "records", "forgotten", "new"]

# A mix of one ranking is not a mix.
MIN_SOURCES = 2
# With fewer rankings under way, those never started count as the others.
FEW_SOURCES = 4
# Duels left before a record, and days without a duel, that count for half of the most.
NEAR = 15
IDLE = 30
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
    placement_progress: float = 0.0
    nb_rounds: int = 0
    # Nobody had played it before this session.
    is_new: bool = False
    # Since the last duel of this person before this session. None without any.
    idle_days: float | None = None

    @property
    def duels_left(self) -> float | None:
        """About how many before its next record; None with the last one."""
        rounds = next((r for r in sorted(RECORDS.values()) if self.nb_rounds < r), None)
        if rounds is None:
            return None
        # Up to the first record, each duel counts.
        missing = rounds - self.nb_rounds
        if rounds == PLACEMENT_MATCH_THRESHOLD:
            missing = (1 - self.placement_progress) * rounds
        return missing * self.nb_tracks / 2

    @property
    def near(self) -> float:
        """How close a record is, 0 to 1."""
        left = self.duels_left
        return 0.0 if left is None else 1 / (1 + left / NEAR)

    @property
    def idle(self) -> float:
        """How long it has been left alone, 0 to 1."""
        return self.idle_days / (self.idle_days + IDLE) if self.idle_days else 0.0

    @property
    def dose(self) -> int:
        """Duels in a row that do not tire yet, about those of the dose of the ranking alone."""
        return min(self.nb_tracks, self.nb_tracks * (self.nb_tracks - 1) // 2, DUELS_BEFORE_PAUSE)


def belongs(source: Source, kind: MixKind) -> bool:
    if kind == "records":
        return not source.is_new and source.duels_left is not None
    if kind == "forgotten":
        return (source.idle_days or 0) >= MIX_FORGOTTEN_DAYS
    return source.is_new if kind == "new" else True


def available_kinds(sources: Sequence[Source]) -> list[MixKind]:
    """The classic one always, the others when there is enough to mix."""
    return [k for k in get_args(MixKind) if k == "classic" or sum(belongs(s, k) for s in sources) >= MIN_SOURCES]


def choose_source(
    sources: Sequence[Source], played: Sequence[int], kind: MixKind = "classic", rng: random.Random | None = None
) -> Source:
    """Where the next duel comes from. ``played``: the ranking of each duel of the session, oldest first.

    Drawn at random, with better chances for the most useful ones, so that nobody can guess what comes next. The more
    rankings the session has met, the more it goes back to them: a few that move, rather than thirty with one duel.
    """
    rng = rng or random.Random()
    pool = [s for s in sources if belongs(s, kind)] or list(sources)
    met = [s for s in pool if s.playlist_id in played]
    others = [s for s in pool if s not in met]
    if kind == "classic" and sum(not s.is_new for s in others) + len(met) >= FEW_SOURCES:
        opens_new = any(s.is_new for s in others) and rng.random() < MIX_NEW_CHANCE
        others = [s for s in others if s.is_new == opens_new]
    opens = rng.random() < MIX_VARIETY / (MIX_VARIETY + len(met))

    # Another one may have to do; then one heard enough, rather than nothing at all.
    for is_tired in (True, False):
        for group in (others, met) if opens else (met, others):
            weights = [_worth(s, kind) * _variety(s, sources, played, is_tired=is_tired) for s in group]
            if any(weights):
                return rng.choices(group, weights)[0]
    return rng.choice([s for s in pool if s.playlist_id not in played[-1:]] or pool)


def _worth(source: Source, kind: MixKind) -> float:
    """What a duel there brings, whatever was just played."""
    if kind == "records":
        return source.near**2
    if kind == "forgotten":
        return source.idle + source.near
    if kind == "new":
        return 1.0
    # One that has every record comes for the pleasure of hearing it again.
    return 0.2 + 2 * source.near + source.idle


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

    def choose(self, kind: MixKind, *, after: int | None = None) -> Source:
        """``after``: the ranking of the duel on screen, not answered yet. The next one can be found meanwhile."""
        return choose_source(self.sources, self.played if after is None else [*self.played, after], kind)


class MixService:
    @staticmethod
    def load(db: Session, *, user_id: int) -> Mix:
        """`409` without anything to rank."""
        now = datetime.now(UTC)
        recent = db.execute(
            select(Comparison.playlist_id, Comparison.created_at, Comparison.comparison_id)
            .where(Comparison.user_id == user_id, Comparison.created_at > now - SESSION_MAX_AGE)
            .order_by(Comparison.created_at.desc(), Comparison.comparison_id.desc())
        )
        played: list[int] = []
        later, first_id = now, None
        for playlist_id, created_at, comparison_id in recent:
            if later - _aware(created_at) > SESSION_GAP:
                break
            played.append(playlist_id)
            later, first_id = _aware(created_at), comparison_id

        before = (
            select(Comparison.playlist_id, func.max(Comparison.created_at).label("last_at"))
            .where(Comparison.user_id == user_id, true() if first_id is None else Comparison.comparison_id < first_id)
            .group_by(Comparison.playlist_id)
            .subquery()
        )
        rows = db.execute(
            select(
                Playlist.playlist_id,
                Playlist.nb_tracks,
                Album.artist,
                Playlist.placement_progress,
                Playlist.nb_rounds,
                Playlist.nb_comparisons,
                before.c.last_at,
            )
            .outerjoin(Album, Album.album_id == Playlist.album_id)
            .outerjoin(before, before.c.playlist_id == Playlist.playlist_id)
            .where(accessible_to(user_id), Playlist.nb_tracks >= 2)
        )
        times = Counter(played)
        sources = [
            Source(
                playlist_id=row.playlist_id,
                nb_tracks=row.nb_tracks,
                artist=row.artist,
                placement_progress=row.placement_progress,
                nb_rounds=row.nb_rounds,
                is_new=row.last_at is None and row.nb_comparisons <= times[row.playlist_id],
                idle_days=(now - _aware(row.last_at)) / timedelta(days=1) if row.last_at else None,
            )
            for row in rows
        ]
        if not sources:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Import an album to start a mix")
        return Mix(sources, played[::-1])


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)  # SQLite, in the tests
