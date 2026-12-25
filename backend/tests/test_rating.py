"""Ratings refitted on the history: each result expected of them, on simulated listeners with fixed seeds."""

import random
import statistics

import pytest

from app.services.rating_service import (
    SPREAD,
    START_RATING,
    Ranking,
    Tally,
    TrackRating,
    Voice,
    are_settled,
    are_tied,
    refit,
    refit_pair,
    start_period,
    tie_groups,
)
from simulations.product import lean
from simulations.regimes import Listener


def new(size: int) -> Ranking:
    return Ranking({track: TrackRating() for track in range(size)})


def found(ranking: Ranking) -> list[float]:
    return [track.rating for track in ranking.tracks.values()]


def duels(voice: int, hidden: list[float], count: int, rng: random.Random, **habits) -> list[Tally]:
    """Random pairs, all four answers available."""
    judge, out = Listener(hidden, rng, **habits), []
    for _ in range(count):
        a, b = rng.sample(range(len(hidden)), 2)
        out.append(Tally(voice, a, b, judge.answer(a, b, True)))
    return out


def ratings(size: int, tallies: list[Tally]) -> list[float]:
    ranking = new(size)
    refit(ranking, tallies, sweeps=30)
    return found(ranking)


def lead(values: list[float]) -> float:
    return values[0] - statistics.fmean(values[1:])


def mean_over(seeds: int, measure) -> float:
    return statistics.fmean(measure(random.Random(seed)) for seed in range(seeds))


def test_without_duels_every_track_stays_at_the_start():
    ranking = new(5)
    refit(ranking, [])
    assert found(ranking) == [START_RATING] * 5
    assert ranking.spread == pytest.approx(SPREAD)


def test_the_order_of_the_duels_does_not_matter():
    rng = random.Random(1)
    tallies = duels(0, [rng.gauss(1000, 200) for _ in range(10)], 100, rng)
    before = ratings(10, tallies)
    rng.shuffle(tallies)
    assert ratings(10, tallies) == pytest.approx(before, abs=1e-6)


def test_much_better_says_more_than_better():
    gaps = {}
    for answer in (2, 1, 0):
        a, b = ratings(2, [Tally(0, 0, 1, answer)])
        gaps[answer] = a - b
    assert gaps[2] > 1.3 * gaps[1] > 0
    assert gaps[0] == pytest.approx(0)


def test_the_meaning_of_much_better_is_learned_for_each_person():
    strong_gaps = {}
    for threshold in (150.0, 900.0):
        rng = random.Random(2)
        ranking = new(30)
        refit(ranking, duels(0, [rng.gauss(1000, 300) for _ in range(30)], 600, rng, threshold=threshold), sweeps=30)
        strong_gaps[threshold] = ranking.voices[0].strong_gap
    assert 80 < strong_gaps[150.0] < 260
    assert strong_gaps[900.0] > 600


def test_a_draw_brings_two_tracks_together():
    known = [Tally(0, 0, 2, 1, 4), Tally(0, 2, 1, 1, 4)]
    apart, closer = ratings(3, known), ratings(3, [*known, Tally(0, 0, 1, 0, 2)])
    assert closer[0] - closer[1] < apart[0] - apart[1]


def test_the_doubt_shrinks_with_the_duels_and_tells_what_is_settled():
    ranking = new(12)
    refit(ranking, [Tally(0, 0, 1, 1)])
    first, second, unknown, *_ = ranking.tracks.values()
    assert not are_settled(first, second)
    assert first.doubt < unknown.doubt
    refit(ranking, [Tally(0, *pair, 2) for other in range(2, 12) for pair in ((0, other), (other, 1))], sweeps=30)
    assert are_settled(first, second)


@pytest.mark.parametrize("answer", [1, 2])
def test_a_first_duel_moves_both_tracks_as_much(answer):
    ranking = new(10)
    refit_pair(ranking, (0, 1), answer, [Tally(0, 0, 1, answer)])
    up, down = (track - START_RATING for track in found(ranking)[:2])
    assert up == pytest.approx(-down, abs=2)
    assert 40 < up < 250


@pytest.mark.parametrize("answer", [1, 2])
def test_one_more_sweep_changes_nothing(answer):
    """With so few answers, the threshold of "much better" used to swing between two values for ever."""
    duels = [Tally(0, 0, 1, answer)]
    ranking, longer = new(4), new(4)
    refit(ranking, duels, sweeps=30)
    refit(longer, duels, sweeps=31)
    assert found(ranking) == pytest.approx(found(longer), abs=0.1)
    assert ranking.voices[0].strong_gap == pytest.approx(longer.voices[0].strong_gap, rel=0.001)


def test_the_track_just_preferred_never_goes_down():
    """600 points ahead and only "better": the calculation brings it closer, at the next full refit."""
    ranking = new(2)
    tallies = [Tally(0, 0, 1, 2, 10)]
    refit(ranking, tallies, sweeps=30)
    before = found(ranking)
    refit_pair(ranking, (0, 1), 1, [*tallies, Tally(0, 0, 1, 1, 3)])
    assert found(ranking)[0] >= before[0]
    assert found(ranking)[1] <= before[1]
    refit(ranking, [*tallies, Tally(0, 0, 1, 1, 3)])
    assert found(ranking)[0] < before[0]


def test_whoever_repeats_their_answers_teaches_less_each_time():
    """Four tracks, six pairs that each come back ten times: always the same answer, or the luck of each duel."""
    repeat = {}
    for mood in ("steady", "noisy"):
        learned = []
        for seed in range(20):
            rng, ranking = random.Random(seed), new(4)
            judge = Listener([900.0, 850.0, 800.0, 750.0], rng, mood=mood)
            pairs = [(a, b) for a in range(4) for b in range(a)] * 10
            # Whichever side a track is on, it is the same pair.
            pairs = [pair if rng.random() < 0.5 else pair[::-1] for pair in pairs]
            refit(ranking, [Tally(0, a, b, judge.answer(a, b, True)) for a, b in pairs], sweeps=30)
            learned.append(ranking.voices[0].repeat)
        repeat[mood] = statistics.fmean(learned)
    assert repeat["steady"] > 0.7
    assert repeat["noisy"] < 0.2


def test_a_pair_that_met_once_counts_in_full():
    def after(meetings: int, repeat: float) -> float:
        ranking = Ranking({0: TrackRating(), 1: TrackRating()}, {0: Voice(repeat=repeat)})
        refit_pair(ranking, (0, 1), 1, [Tally(0, 0, 1, 1, meetings)])
        return ranking.tracks[0].rating

    assert after(1, repeat=1) == after(1, repeat=0)
    assert after(4, repeat=1) == pytest.approx(after(1, repeat=1))  # four copies of one answer
    assert after(4, repeat=0) > after(4, repeat=0.5) > after(4, repeat=1)


def test_duels_about_tracks_out_of_the_ranking_are_left_out():
    known = [Tally(0, 0, 1, 1, 3), Tally(1, 1, 2, 2)]
    assert ratings(3, [*known, Tally(0, 0, 9, 2), Tally(2, 8, 9, 1)]) == pytest.approx(ratings(3, known))


@pytest.mark.parametrize("tally", [Tally(0, 0, 0, 1), Tally(0, 0, 1, 3)])
def test_a_duel_that_makes_no_sense_is_an_error_not_a_crash(tally):
    with pytest.raises(ValueError):
        refit(new(2), [tally])


def test_a_rating_that_cannot_be_computed_never_reaches_the_database():
    ranking = Ranking({0: TrackRating(float("nan")), 1: TrackRating()})
    with pytest.raises(ValueError):
        refit(ranking, [Tally(0, 0, 1, 1)])


def test_the_closest_tracks_are_tied_first():
    tracks = [TrackRating(rating, 20) for rating in (1000, 998.8, 998.4, 998.1, 700, 500, 499)]
    # 998.8 is close enough to 1000, within 1.4 points, but closer to the next two.
    assert tie_groups(tracks) == [None, 1, 1, 1, None, 5, 5]
    assert tie_groups([]) == []


def test_a_large_margin_is_not_enough_for_a_tie():
    """A real ranking, where every track was tied with a neighbour, and 406 with 68. Only 811 and 806 are."""
    margins = {811: 250, 806: 224, 646: 248, 517: 261, 483: 247, 406: 304, 68: 309}
    groups = tie_groups([TrackRating(rating, margin / 2) for rating, margin in margins.items()])
    assert groups == [0, 0, None, None, None, None, None]


def test_a_track_hardly_known_does_not_tie_two_others():
    """The first one could be anywhere, but the duels do separate the other two."""
    tracks = [TrackRating(1000, 250), TrackRating(997, 60), TrackRating(990, 60)]
    assert are_tied(tracks[0], tracks[2]) and not are_tied(tracks[1], tracks[2])
    assert tie_groups(tracks) == [0, 0, None]


# --- several people ---


@pytest.mark.parametrize("count", [100, 300])
def test_someone_alone_finds_the_real_lead_of_a_track(count):
    hidden = [1200.0] + [800.0] * 11
    assert mean_over(10, lambda rng: lead(ratings(12, duels(0, hidden, count, rng)))) == pytest.approx(400, abs=80)


def test_many_people_with_few_duels_give_a_ranking_as_spread_out():
    hidden = [1200.0] + [800.0] * 11
    crowd = lambda rng: [t for who in range(50) for t in duels(who, hidden, 3, rng)]  # noqa: E731
    assert mean_over(5, lambda rng: lead(ratings(12, crowd(rng)))) > 280


def test_someone_with_five_times_the_duels_does_not_get_five_times_the_say():
    """1 when the ranking is the taste of the most active one, 0 halfway between two opposite tastes."""

    def share(rng: random.Random, one_voice: bool) -> float:
        taste = [rng.gauss(0, 200) for _ in range(12)]
        tallies = duels(0, taste, 300, rng) + duels(0 if one_voice else 1, [-t for t in taste], 60, rng)
        return lean(ratings(12, tallies), taste)

    assert mean_over(10, lambda rng: share(rng, one_voice=False)) < 0.35
    assert mean_over(10, lambda rng: share(rng, one_voice=True)) > 0.5


def test_a_newcomer_does_not_turn_the_ranking_upside_down():
    def largest_move(rng: random.Random) -> float:
        taste = [rng.gauss(0, 200) for _ in range(12)]
        alone = duels(0, taste, 200, rng)
        after = ratings(12, alone + duels(1, [-t for t in taste], 3, rng))
        return max(abs(a - b) for a, b in zip(after, ratings(12, alone), strict=True))

    assert mean_over(10, largest_move) < 130


# --- periods ---


def test_a_new_period_starts_from_the_ratings_found_then_lets_them_move_with_time():
    rng = random.Random(3)
    ranking = new(10)
    refit(ranking, duels(0, [rng.gauss(1000, 200) for _ in range(10)], 200, rng), sweeps=30)
    before = found(ranking)
    start_period(ranking)
    refit(ranking, [])
    assert found(ranking) == pytest.approx(before)

    moves = []
    for months in (0, 24):
        ranking.months = months
        refit(ranking, [Tally(0, 0, 1, 2 if before[0] < before[1] else -2)], sweeps=30)
        moves.append(abs(found(ranking)[0] - before[0]))
        refit(ranking, [], sweeps=30)
    assert moves[1] > 2 * moves[0] > 0
    ranking.months = 1000
    refit(ranking, [])
    assert max(track.doubt for track in ranking.tracks.values()) <= ranking.spread + 1e-6
