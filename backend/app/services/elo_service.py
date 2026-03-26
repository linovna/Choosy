from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

REGULAR_K_FACTOR = 32.0
PLACEMENT_K_FACTOR = 64.0
PLACEMENT_MATCH_THRESHOLD = 5

MatchResult = Literal["A", "B", "D", "draw"]


def is_provisional(matches_played: int, placement_match_threshold: int = PLACEMENT_MATCH_THRESHOLD) -> bool:
    """Return whether a track is still in its placement phase."""
    return matches_played < placement_match_threshold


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

    Accepted draw values are "D" (database format) and "draw" (algorithm doc format).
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
        provisional_a = is_provisional(payload.matches_played_a, placement_match_threshold)
        provisional_b = is_provisional(payload.matches_played_b, placement_match_threshold)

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
