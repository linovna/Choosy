"""First answers, right scores, long run: the measures of simulations.regimes and what the study rests on."""

import math
import statistics

import pytest

from simulations.convergence import LOGIT
from simulations.regimes import at, follow, measures, settled_spread

pytestmark = pytest.mark.simulation


def mean(name: str, key: str, generation: int, **setting) -> float:
    """A measure after this many duels per track, 50 tracks, mean of 12 playlists."""
    runs = [follow(name, seed, generations=generation, **setting) for seed in range(12)]
    return statistics.fmean(at(run[key], run["marks"], generation) for run in runs)


def test_what_a_ranking_is_worth():
    truth = [0.0, 100.0, 200.0, 300.0, 400.0, 500.0]
    exact = measures(truth, truth)
    assert exact["order"] == exact["far"] == exact["third"] == exact["slope"] == 1 and exact["error"] == 0

    squeezed = measures([rating / 4 for rating in truth], truth)  # the right order, on a scale four times too small
    assert squeezed["order"] == 1 and squeezed["match"] == pytest.approx(1)
    assert squeezed["slope"] == pytest.approx(0.25) and squeezed["error"] == pytest.approx(0.75)

    one_swap = measures(truth, truth, before=[100.0, 0.0, *truth[2:]])
    assert one_swap["swapped"] == pytest.approx(1 / 15)


def test_elo_squeezes_the_scale_and_a_refit_does_not():
    # Elo is a gradient step of constant size: after n even duels its ratings have covered 1 - exp(-n K LOGIT / 4)
    # of the way to the hidden ones, and they keep a noise of sqrt(K / (2 LOGIT)) points for ever.
    assert mean("elo + balanced", "slope", 10) == pytest.approx(1 - math.exp(-10 * 32 * LOGIT / 4), abs=0.06)
    assert settled_spread(32) == pytest.approx(52.7, abs=0.1)
    assert 0.8 < mean("fitted + balanced", "slope", 10) < 1.3


def test_piles_then_duels_sort_marked_tastes_in_broad_strokes():
    # After 50 answers, pairs of tracks further apart than the spread of the playlist.
    def far(name: str) -> float:
        return mean(name, "far", 2, shape="wide")

    assert far("piles, fitted + balanced") > far("fitted + balanced") + 0.01 > far("app") + 0.03


def test_a_fitted_spread_does_not_stretch_the_scores_of_a_hesitant_listener():
    # Even duels say nothing of the scale: with few duels it comes from the spread the reading assumes.
    # Held at 300 points, the scores of a listener twice as hesitant come out stretched; fitted, far less.
    def error(name: str) -> float:
        return mean(name, "error", 10, doubt=2.0)

    assert error("fitted spread + balanced") < error("fitted + balanced") - 0.4


def test_who_plays_depends_on_how_the_duels_are_chosen():
    # Duels played by the best tenth of the tracks, the mean of all tracks being 1.
    def best_tenth(name: str) -> float:
        runs = [follow(name, seed, size=30, generations=10, shape="wide", share=1.0, start=1) for seed in range(4)]
        return statistics.fmean(run["tenths"][0] for run in runs)

    balanced = best_tenth("fitted spread + balanced")
    assert balanced == pytest.approx(1, abs=0.05)
    assert best_tenth("fitted spread + app") < 0.8 < balanced < 1.15 < best_tenth("fitted spread + favourites x1.5")
