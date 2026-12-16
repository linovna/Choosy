"""How the application ranked until December 2026: an Elo with two K-factors, and the closest pair first.

Only kept as a point of comparison for the simulations.
"""

from __future__ import annotations

import random
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from itertools import combinations
from typing import Literal

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD, is_provisional

REGULAR_K_FACTOR = 32.0
PLACEMENT_K_FACTOR = 64.0

MatchResult = Literal["A", "B", "D", "draw"]


def elo_adjustment(
    rating_a: float,
    rating_b: float,
    score_a: float,
    k_a: float = REGULAR_K_FACTOR,
    k_b: float = REGULAR_K_FACTOR,
) -> tuple[float, float]:
    """Compute updated Elo ratings for two tracks after one match."""
    if score_a not in (0.0, 0.5, 1.0):
        raise ValueError("score_a must be 0, 0.5, or 1")

    expected_a = 1.0 / (1.0 + 10.0 ** ((rating_b - rating_a) / 400.0))
    expected_b = 1.0 - expected_a
    score_b = 1.0 - score_a

    new_rating_a = rating_a + (k_a * (score_a - expected_a))
    new_rating_b = rating_b + (k_b * (score_b - expected_b))
    return new_rating_a, new_rating_b


def elo_adjustment_from_result(
    rating_a: float,
    rating_b: float,
    result: MatchResult,
    provisional_a: bool = False,
    provisional_b: bool = False,
    placement_k_factor: float = PLACEMENT_K_FACTOR,
    regular_k_factor: float = REGULAR_K_FACTOR,
) -> tuple[float, float]:
    """
    Apply Elo update from string result with independent K-factors.

    "D" is a draw, as in the database; "draw" is accepted too.
    """
    score_map: dict[MatchResult, float] = {
        "A": 1.0,
        "B": 0.0,
        "D": 0.5,
        "draw": 0.5,
    }
    if result not in score_map:
        raise ValueError("result must be 'A', 'B', 'D', or 'draw'")

    k_a = placement_k_factor if provisional_a else regular_k_factor
    k_b = placement_k_factor if provisional_b else regular_k_factor

    return elo_adjustment(
        rating_a=rating_a,
        rating_b=rating_b,
        score_a=score_map[result],
        k_a=k_a,
        k_b=k_b,
    )


@dataclass(frozen=True)
class EloUpdateInput:
    """Value object for deterministic rating update computations."""

    rating_a: float
    rating_b: float
    matches_played_a: int
    matches_played_b: int
    result: MatchResult


@dataclass(frozen=True)
class EloUpdateResult:
    """Computed Elo update output."""

    rating_a_after: float
    rating_b_after: float
    provisional_a: bool
    provisional_b: bool
    k_factor_a: float
    k_factor_b: float


class EloService:
    """Pure Elo service. No database or framework coupling."""

    @staticmethod
    def update_ratings(
        payload: EloUpdateInput,
        placement_match_threshold: int = PLACEMENT_MATCH_THRESHOLD,
        placement_k_factor: float = PLACEMENT_K_FACTOR,
        regular_k_factor: float = REGULAR_K_FACTOR,
    ) -> EloUpdateResult:
        provisional_a = payload.matches_played_a < placement_match_threshold
        provisional_b = payload.matches_played_b < placement_match_threshold

        rating_a_after, rating_b_after = elo_adjustment_from_result(
            rating_a=payload.rating_a,
            rating_b=payload.rating_b,
            result=payload.result,
            provisional_a=provisional_a,
            provisional_b=provisional_b,
            placement_k_factor=placement_k_factor,
            regular_k_factor=regular_k_factor,
        )

        return EloUpdateResult(
            rating_a_after=rating_a_after,
            rating_b_after=rating_b_after,
            provisional_a=provisional_a,
            provisional_b=provisional_b,
            k_factor_a=placement_k_factor if provisional_a else regular_k_factor,
            k_factor_b=placement_k_factor if provisional_b else regular_k_factor,
        )


def closest_pair(
    ratings: Sequence[float], played: Sequence[int], recent: Mapping[tuple[int, int], int], rng: random.Random
) -> tuple[int, int]:
    """A track in placement first, against a settled one if possible; then the two closest ratings. Ties at random."""

    def cost(a: int, b: int) -> tuple[float, int]:
        return abs(ratings[a] - ratings[b]), recent.get((min(a, b), max(a, b)), 0)

    tracks = range(len(ratings))
    provisional = [t for t in tracks if is_provisional(played[t])]
    if not provisional:
        return min(combinations(tracks, 2), key=lambda pair: (*cost(*pair), rng.random()))
    seed = min(provisional, key=lambda t: (played[t], rng.random()))
    others = [t for t in tracks if t != seed]
    settled = [t for t in others if not is_provisional(played[t])]
    return seed, min(settled or others, key=lambda t: (*cost(seed, t), played[t], rng.random()))
