from __future__ import annotations

import random
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from itertools import combinations
from typing import TypeVar

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD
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
    ) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
        if len(candidates) < 2:
            return None
        rng = rng or random.Random()

        provisional = [c for c in candidates if is_provisional(c.matches_played, placement_match_threshold)]

        if provisional:
            seed = _pick_best(provisional, key=lambda c: (c.matches_played,), rng=rng)
            others = [c for c in candidates if c.track_id != seed.track_id]
            stable = [c for c in others if not is_provisional(c.matches_played, placement_match_threshold)]
            pool = stable or others
            opponent = _pick_best(
                pool,
                key=lambda c: (
                    abs(seed.elo_rating - c.elo_rating),
                    _repeat_count(seed.track_id, c.track_id, recent_pair_counts),
                    c.matches_played,
                ),
                rng=rng,
            )
            return seed, opponent

        return _pick_best(
            combinations(candidates, 2),
            key=lambda pair: (
                abs(pair[0].elo_rating - pair[1].elo_rating),
                _repeat_count(pair[0].track_id, pair[1].track_id, recent_pair_counts),
            ),
            rng=rng,
        )
