"""Duels with strong choices: how an answer is read, and the algorithm proposed in docs/ranking/answers.md."""

import math
import statistics

import pytest

from simulations.convergence import LOGIT
from simulations.strong import follow, information, interval, push, sigmoid

pytestmark = pytest.mark.simulation
THRESHOLD = 400 * LOGIT
PROPOSED = "fitted, fitted threshold + balanced"


def accuracy(name: str, **setting) -> float:
    """Pairs in the right order after 3 duels per track, 50 tracks, mean of 30 playlists."""
    return statistics.fmean(follow(name, seed, generations=3, **setting)["accuracy"][-1] for seed in range(30))


def test_every_answer_is_an_interval_on_the_gap():
    # Without strong choices, a win pushes the ratings like Elo: 1 - expected score.
    slope, curvature = push(0.7, *interval(1, THRESHOLD, strong_allowed=False))
    assert slope == pytest.approx(1 - sigmoid(0.7))
    assert curvature == pytest.approx(sigmoid(0.7) * (1 - sigmoid(0.7)))

    for gap in (-2.0, 0.0, 0.7, 3.0):
        answers = [interval(answer, THRESHOLD, strong_allowed=True) for answer in (2, 1, -1, -2)]
        assert sum(sigmoid(gap - low) - sigmoid(gap - high) for low, high in answers) == pytest.approx(1)
        for low, high in answers:  # the push is the slope of the log-probability of the answer

            def log_probability(x: float, low: float = low, high: float = high) -> float:
                return math.log(sigmoid(x - low) - sigmoid(x - high))

            numeric = (log_probability(gap + 1e-5) - log_probability(gap - 1e-5)) / 2e-5
            assert push(gap, low, high)[0] == pytest.approx(numeric, abs=1e-6)

    # An even duel carries 1/4 of information, at most 5/16 with strong choices; a lopsided one, many times more.
    assert information(0.0, THRESHOLD, strong_allowed=False) == 0.25
    assert max(information(0.0, t / 100) for t in range(1, 500)) == pytest.approx(5 / 16, abs=1e-4)
    assert information(600 * LOGIT, THRESHOLD) > 6 * information(600 * LOGIT, THRESHOLD, strong_allowed=False)


def test_strong_choices_help_and_misuse_does_not_hurt():
    binary = accuracy(PROPOSED, share=0.0, start=0.0)
    assert binary == accuracy("fitted, strong ignored + balanced", share=0.0, start=0.0)  # plain Bradley-Terry
    assert binary > accuracy("app", share=0.0, start=0.0)
    assert accuracy(PROPOSED, share=0.2) > binary + 0.005
    assert accuracy(PROPOSED) > binary + 0.015
    # A listener who says "strong" whenever the quota allows: the threshold learnt falls towards zero, little is lost.
    assert accuracy(PROPOSED, share=0.2, habit="always") > binary - 0.015
