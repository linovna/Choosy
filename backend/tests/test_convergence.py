"""What the services of the application give in few duels, dose and surprises included, on simulated listeners.

The floors sit a few points under the values measured with 100 playlists: python -m simulations.application.
"""

import statistics
from functools import cache

import pytest

from simulations import convergence
from simulations.application import follow
from simulations.convergence import order_accuracy, rating_error, reached


@cache
def mean(measure: str, shape: str, duels_per_track: int, size: int = 50) -> float:
    return statistics.fmean(run[measure][duels_per_track - 1] for run in runs(shape, size))


@cache
def runs(shape: str, size: int) -> list[dict[str, list[float]]]:
    return [follow(seed, size, shape) for seed in range(12)]


def test_measures():
    hidden = [900.0, 1000.0, 1100.0]
    assert order_accuracy([1, 2, 3], hidden) == 1
    assert order_accuracy([3, 2, 1], hidden) == 0
    assert order_accuracy([800, 800, 800], hidden) == 0.5
    assert rating_error([700, 800, 900], hidden) == 0  # only the gaps count
    assert reached([0.7, 0.9, 0.7, 0.8, 0.9], 0.8) == 4
    assert reached([0.7, 0.9, 0.7], 0.8) is None


@pytest.mark.parametrize(
    "shape, size, duels, order, points",
    [
        ("narrow", 50, 2, 0.67, 175),
        ("narrow", 50, 10, 0.81, 112),
        ("narrow", 50, 20, 0.86, 85),
        ("wide", 50, 2, 0.75, 465),
        ("wide", 50, 10, 0.91, 190),
        ("wide", 50, 20, 0.94, 120),
        ("narrow", 12, 2, 0.65, 185),
        ("narrow", 12, 10, 0.81, 115),
    ],
)
def test_the_ranking_is_right_early_then_precise(shape, size, duels, order, points):
    assert mean("order", shape, duels, size) > order
    assert mean("points", shape, duels, size) < points


def test_it_does_better_than_the_application_before():
    """The Elo with two K-factors and the closest pairs, used until December 2026, could only win or lose."""
    former = [convergence.simulate("current", 50, duels_per_track=10, mood="noisy", seed=seed) for seed in range(12)]
    assert mean("order", "narrow", 10) > convergence.mean_curve(former, "accuracy")[9]
