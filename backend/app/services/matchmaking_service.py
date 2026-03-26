from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations
from typing import Mapping

from app.services.elo_service import PLACEMENT_MATCH_THRESHOLD, is_provisional


@dataclass(frozen=True)
class MatchmakingCandidate:
    """Minimal playlist-scoped snapshot used by the pure matcher."""

    track_id: int
    elo_rating: float
    matches_played: int


PairKey = tuple[int, int]


def _canonical_pair_key(track_a_id: int, track_b_id: int) -> PairKey:
    return (track_a_id, track_b_id) if track_a_id <= track_b_id else (track_b_id, track_a_id)


def _repeat_count(track_a_id: int, track_b_id: int, recent_pair_counts: Mapping[PairKey, int] | None) -> int:
    if not recent_pair_counts:
        return 0
    return recent_pair_counts.get(_canonical_pair_key(track_a_id, track_b_id), 0)


class MatchmakingService:
    """Pure deterministic pairing logic for ranking sessions."""

    @staticmethod
    def select_matchup(
        candidates: list[MatchmakingCandidate],
        recent_pair_counts: Mapping[PairKey, int] | None = None,
        placement_match_threshold: int = PLACEMENT_MATCH_THRESHOLD,
    ) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
        if len(candidates) < 2:
            return None

        ordered = sorted(candidates, key=lambda c: (c.matches_played, c.track_id))
        provisional = [
            c for c in ordered if is_provisional(c.matches_played, placement_match_threshold)
        ]

        if provisional:
            seed = provisional[0]
            stable_opponents = [
                c
                for c in ordered
                if c.track_id != seed.track_id
                and not is_provisional(c.matches_played, placement_match_threshold)
            ]
            fallback_opponents = [c for c in ordered if c.track_id != seed.track_id]
            pool = stable_opponents if stable_opponents else fallback_opponents

            opponent = min(
                pool,
                key=lambda c: (
                    abs(seed.elo_rating - c.elo_rating),
                    _repeat_count(seed.track_id, c.track_id, recent_pair_counts),
                    c.matches_played,
                    c.track_id,
                ),
            )
            return seed, opponent

        return min(
            combinations(ordered, 2),
            key=lambda pair: (
                abs(pair[0].elo_rating - pair[1].elo_rating),
                _repeat_count(pair[0].track_id, pair[1].track_id, recent_pair_counts),
                pair[0].track_id,
                pair[1].track_id,
            ),
        )
