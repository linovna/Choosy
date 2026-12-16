from __future__ import annotations

import random
from collections import Counter
from collections.abc import Callable, Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from itertools import combinations, count
from math import ceil
from typing import TypeVar

from app.core.ranking import DUELS_PER_DOSE, PLACEMENT_MATCH_THRESHOLD
from app.services.elo_service import is_provisional


@dataclass(frozen=True)
class MatchmakingCandidate:
    """Minimal playlist-scoped snapshot used by the pure matcher."""

    track_id: int
    elo_rating: float
    matches_played: int


PairKey = tuple[int, int]
T = TypeVar("T")


def _pick_best(items: Iterable[T], key: Callable[[T], tuple], rng: random.Random) -> T:
    """Return the item with the lowest key, breaking exact ties at random.

    Without this, ties were broken by track id, i.e. by playlist order: on a fresh
    playlist (every track at the same rating) neighbouring tracks, often from the
    same album, always met first.
    """
    best: list[T] = []
    best_key: tuple | None = None
    for item in items:
        k = key(item)
        if best_key is None or k < best_key:
            best, best_key = [item], k
        elif k == best_key:
            best.append(item)
    return rng.choice(best)


def _canonical_pair_key(track_a_id: int, track_b_id: int) -> PairKey:
    return (track_a_id, track_b_id) if track_a_id <= track_b_id else (track_b_id, track_a_id)


def _repeat_count(track_a_id: int, track_b_id: int, recent_pair_counts: Mapping[PairKey, int] | None) -> int:
    if not recent_pair_counts:
        return 0
    return recent_pair_counts.get(_canonical_pair_key(track_a_id, track_b_id), 0)


class DuelSession:
    """The duels one person just played in a playlist, oldest first, and how much they repeat the same tracks.

    They are counted in doses. In the first one, a track plays ``DUELS_PER_DOSE`` duels at most and a pair meets
    once; each dose after it allows as much again.
    """

    def __init__(self, duels: Sequence[PairKey] = ()) -> None:
        self.last_tracks = frozenset(duels[-1]) if duels else frozenset()
        self._duels_of = Counter(track_id for duel in duels for track_id in duel)
        self._meetings = Counter(_canonical_pair_key(*duel) for duel in duels)
        # The dose these duels have reached.
        self.dose = max(
            1,
            ceil(max(self._duels_of.values(), default=0) / DUELS_PER_DOSE),
            max(self._meetings.values(), default=0),
        )

    def has_room(self, track_id: int, dose: int) -> bool:
        return self._duels_of[track_id] < dose * DUELS_PER_DOSE

    def met_enough(self, dose: int) -> set[PairKey]:
        """The pairs that cannot meet again in this dose."""
        return {pair for pair, meetings in self._meetings.items() if meetings >= dose}

    def is_over_before(self, track_a_id: int, track_b_id: int) -> bool:
        """Whether this duel would open a new dose: the moment to suggest something else."""
        return not (
            self.has_room(track_a_id, self.dose)
            and self.has_room(track_b_id, self.dose)
            and _canonical_pair_key(track_a_id, track_b_id) not in self.met_enough(self.dose)
        )


class MatchmakingService:
    """Pure pairing logic for ranking sessions.

    The priority rules are deterministic; only exact ties are broken at random.
    Pass a seeded ``random.Random`` to make a sequence reproducible.
    """

    @staticmethod
    def select_matchup(
        candidates: list[MatchmakingCandidate],
        recent_pair_counts: Mapping[PairKey, int] | None = None,
        placement_match_threshold: int = PLACEMENT_MATCH_THRESHOLD,
        rng: random.Random | None = None,
        session: DuelSession | None = None,
    ) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
        if len(candidates) < 2:
            return None
        rng = rng or random.Random()
        session = session or DuelSession()

        # The earliest dose that still has a pair; in it, no track plays twice in a row if that can be avoided.
        for dose in count(1):
            fresh = [c for c in candidates if session.has_room(c.track_id, dose)]
            excluded = session.met_enough(dose)
            rested = [c for c in fresh if c.track_id not in session.last_tracks]
            for pool in (rested, fresh):
                pair = _select_among(pool, excluded, recent_pair_counts, placement_match_threshold, rng)
                if pair:
                    return pair


def _select_among(
    candidates: list[MatchmakingCandidate],
    excluded: set[PairKey],
    recent_pair_counts: Mapping[PairKey, int] | None,
    placement_match_threshold: int,
    rng: random.Random,
) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
    """The best pair that is not excluded, or None."""

    def opponents(track: MatchmakingCandidate) -> Iterator[MatchmakingCandidate]:
        return (
            c
            for c in candidates
            if c.track_id != track.track_id and _canonical_pair_key(track.track_id, c.track_id) not in excluded
        )

    provisional = [
        c
        for c in candidates
        if is_provisional(c.matches_played, placement_match_threshold) and next(opponents(c), None)
    ]
    if provisional:
        seed = _pick_best(provisional, key=lambda c: (c.matches_played,), rng=rng)
        pool = list(opponents(seed))
        stable = [c for c in pool if not is_provisional(c.matches_played, placement_match_threshold)]
        opponent = _pick_best(
            stable or pool,
            key=lambda c: (
                abs(seed.elo_rating - c.elo_rating),
                _repeat_count(seed.track_id, c.track_id, recent_pair_counts),
                c.matches_played,
            ),
            rng=rng,
        )
        return seed, opponent

    pairs = [
        (a, b)
        for a, b in combinations(candidates, 2)
        if not excluded or _canonical_pair_key(a.track_id, b.track_id) not in excluded
    ]
    if not pairs:
        return None
    return _pick_best(
        pairs,
        key=lambda pair: (
            abs(pair[0].elo_rating - pair[1].elo_rating),
            _repeat_count(pair[0].track_id, pair[1].track_id, recent_pair_counts),
        ),
        rng=rng,
    )
