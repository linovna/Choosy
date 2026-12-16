"""Speed of convergence of the real matchmaking and Elo services, on simulated playlists with fixed seeds.

The floors sit a few points under the measured values. The full comparison: python -m simulations.convergence.
"""

import statistics
from functools import cache

import pytest

from simulations.convergence import Run, mean_curve, order_accuracy, rating_error, reached, simulate

SIZE = 50


@cache
def runs(strategy: str, mood: str) -> list[Run]:
    return [simulate(strategy, SIZE, duels_per_track=20, mood=mood, seed=seed) for seed in range(10)]


def accuracy(strategy: str, mood: str, duels_per_track: int) -> float:
    return mean_curve(runs(strategy, mood), "accuracy")[duels_per_track - 1]


def test_measures():
    hidden = [900.0, 1000.0, 1100.0]
    assert order_accuracy([1, 2, 3], hidden) == 1
    assert order_accuracy([3, 2, 1], hidden) == 0
    assert order_accuracy([800, 800, 800], hidden) == 0.5
    assert rating_error([700, 800, 900], hidden) == 0  # only the gaps count
    assert reached([0.7, 0.9, 0.7, 0.8, 0.9], 0.8) == 4
    assert reached([0.7, 0.9, 0.7], 0.8) is None


def test_placement_ends_quickly_with_a_useful_order():
    """What the user sees when the interface says "Ranked": about 160 duels, 76% of the pairs in order."""
    done = runs("current", "noisy")
    assert all(r.ranked_at is not None and r.ranked_at <= 4 * SIZE for r in done)
    assert statistics.fmean(r.ranked_accuracy for r in done) > 0.72


def test_ten_duels_per_track_give_a_good_order():
    assert accuracy("current", "noisy", 10) > 0.77


@pytest.mark.xfail(strict=True, reason="known limit after the placement, see docs/ranking-study.md")
def test_matchmaking_beats_random_pairs_in_the_long_run():
    """Strict: once the matchmaking is fixed, this test asks to be unmarked."""
    assert accuracy("current", "steady", 20) > accuracy("random", "steady", 20)
