"""Drift, groups, standouts and catalogue: what simulations.product rests on."""

import math
import random
import statistics

import pytest

from app.services.rating_service import rarity, student_tail
from simulations.convergence import LOGIT
from simulations.product import (
    Checkpointed,
    answers_of,
    catalogue,
    drift,
    fit,
    habits,
    lean,
    pooled,
    tally,
    voices,
)

pytestmark = pytest.mark.simulation


def test_a_tally_gives_the_same_ratings_whatever_the_order_of_the_duels():
    rng = random.Random(1)
    games = answers_of(0, [rng.gauss(0, 200) for _ in range(8)], 120, rng)
    found = fit(8, tally(games))
    rng.shuffle(games)
    assert fit(8, tally(games)) == pytest.approx(found, abs=1e-3)

    # Three wins against one, and almost no prior: the gap is the one whose expected score is 3/4.
    gap = fit(2, {(0, 1): [3.0, 1.0]}, prior_sd=1e5)
    assert gap[0] - gap[1] == pytest.approx(math.log(3) / LOGIT, abs=0.5)


def test_someone_with_five_times_the_duels_does_not_get_five_times_the_say():
    def leans(rank) -> float:
        out = []
        for seed in range(6):
            rng = random.Random(seed)
            taste = [rng.gauss(0, 200) for _ in range(12)]
            games = answers_of(0, taste, 300, rng) + answers_of(1, [-t for t in taste], 60, rng)
            out.append(lean(rank(games), taste))
        return statistics.fmean(out)

    everyone_alike = leans(lambda games: pooled(12, games))
    one_voice_each = leans(lambda games: voices(12, games, members=2))
    assert everyone_alike > 0.4
    assert one_voice_each < everyone_alike - 0.2

    # Alone, nothing is lost: the lead of a track 400 points ahead is found as well.
    rng = random.Random(0)
    games = answers_of(0, [400.0] + [0.0] * 11, 300, rng)
    alone, usual = voices(12, games, members=1), pooled(12, games)
    assert alone[0] - statistics.fmean(alone[1:]) == pytest.approx(usual[0] - statistics.fmean(usual[1:]), abs=40)


def test_forgetting_old_duels_squeezes_the_scale_of_the_ratings():
    def scale(name: str, rate: float) -> float:
        runs = [drift(name, seed, size=30, rate=rate, months=12, first=8) for seed in range(4)]
        return statistics.fmean(statistics.fmean(run["scale"][7:]) for run in runs)

    # Binary duels between neighbours say little about how far apart the tracks are: a reading that forgets has
    # fewer answers to find it, whether the tastes stay put or move.
    assert scale("refit, half-life 6 months", 0.0) < scale("refit, whole history", 0.0) - 0.2
    whole = scale("refit, whole history", 40.0)
    assert scale("refit, half-life 6 months", 40.0) < whole - 0.1
    assert whole < scale("doubt grows 20 a month", 40.0) - 0.1


def test_a_year_away_leaves_the_ratings_less_sure():
    reader = Checkpointed(4, period=12.0, drift=15.0)
    reader.wait(13)
    assert reader.kept is not None and reader.held(0) < 1 / reader.kept[0]
    # Thirteen months at 15 points a month: about 54 points of doubt more, squared.
    assert 1 / reader.held(0) - reader.kept[0] == pytest.approx(13 * (15 * LOGIT) ** 2)


def test_a_shrinking_step_still_follows_a_track_that_changes_place():
    runs = [drift("shrinking step", seed, size=30, rate=0.0, months=12, first=10, jump=300.0) for seed in range(8)]
    left = [statistics.fmean(run["moved"][month] for run in runs) for month in (1, 12)]
    assert left[1] < 0.7 * left[0]


def test_the_same_lead_is_rarer_in_an_album_than_in_a_long_playlist():
    assert student_tail(2.228, 10) == pytest.approx(0.025, abs=1e-4)
    assert student_tail(0.0, 5) == 0.5
    assert student_tail(0.01, 5) == pytest.approx(0.5, abs=0.005)

    def chance(size: int, spreads: float) -> float:
        normal = statistics.NormalDist(800, 200)
        others = [normal.inv_cdf((k + 0.5) / (size - 1)) for k in range(size - 1)]
        return rarity([800 + spreads * statistics.stdev(others), *others], 0.0)

    # Two and a half spreads above the others: one album in five has such a best track, one long playlist in two.
    assert chance(12, 2.5) == pytest.approx(0.20, abs=0.02)
    assert chance(100, 2.5) == pytest.approx(0.52, abs=0.02)
    assert chance(12, 5.0) < 0.01
    # The doubt on the rating of the track makes its lead less surprising.
    ratings = [1500.0, *(800 + 40.0 * k for k in range(-5, 6))]
    assert rarity(ratings, 150.0) > rarity(ratings, 0.0)


def test_duels_between_albums_set_the_levels_of_the_albums():
    apart = statistics.fmean(catalogue(seed, across=0)["levels"] for seed in range(3))
    linked = statistics.fmean(catalogue(seed, across=20)["levels"] for seed in range(3))
    assert apart > 150  # nothing says which album is the better one
    assert linked < 90


def test_a_bottom_of_the_playlist_that_is_hardly_known_is_found_squeezed():
    def bottom(**habit: float) -> float:
        return statistics.fmean(habits(seed, **habit)["bottom"] for seed in range(4))

    assert bottom(unsure=4.0) < bottom() - 0.25
