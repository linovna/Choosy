"""Ratings from the duels: Bradley-Terry refitted on the history. Pure functions, without database access.

The listener feels the gap between two ratings with some noise, and an answer says in which interval it fell. The
ratings are those that make all the answers the most likely, each held near its starting point. The reasons, the
measures and what was rejected are in docs/ranking/. The calculation itself is in Rust: `native/src/ratings.rs`.

Everything is in points, on the scale of Elo: 400 points ahead is ten wins for one loss.
"""

from __future__ import annotations

import math
import statistics
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from heapq import heappop, heappush

import choosy_native  # compiled from native/, see its README

from app.core.ranking import (
    FAVOURITES_BELOW,
    FAVOURITES_SHARE,
    MIN_TRACKS_TO_STAND_OUT,
    MOST_FAVOURITES,
    STANDOUT_BELOW,
)

START_RATING = 800.0
LOGIT = math.log(10) / 400

# How spread out the tastes of an average playlist are, and how many imaginary tracks hold the fit near it.
SPREAD = 300.0
SPREAD_WEIGHT = 5
# Student law: the lower, the less a track far from the others is pulled back.
TAIL_DEGREES = 4
# The gap that "much better" means, until the answers of a person tell theirs; the doubt is on its logarithm.
STRONG_GAP = 400.0
STRONG_GAP_DOUBT = 2.0
# Imaginary answers without a draw: one draw is not yet a habit.
DRAW_WEIGHT = 10
# How much an answer given again to the same pair is a mere repeat, until those of a person tell, and how many repeats
# this guess is worth.
REPEAT = 0.5
REPEAT_WEIGHT = 5
# How far the taste of one person is from that of the group, held like the spread.
PERSONAL_SPREAD = 150.0
PERSONAL_WEIGHT = 5
# What a month adds to the doubt on a starting point.
DRIFT = 30.0
# Two tracks are tied when their gap is under this many times its own doubt: next to nothing, so that ties are rare.
TIED_WITHIN = 0.05
# Beyond this many times its own doubt, a gap is almost surely real.
SETTLED_FROM = 2.0

FULL_SWEEPS = 10
# Fewer, and the second track of an even duel would not move as much as the first one.
PAIR_SWEEPS = 5
LARGEST_STEP = 1 / LOGIT

# What the part in Rust needs of the above.
SETTINGS = {
    "logit": LOGIT,
    "start_rating": START_RATING,
    "spread": SPREAD,
    "spread_weight": SPREAD_WEIGHT,
    "tail_degrees": TAIL_DEGREES,
    "strong_gap": STRONG_GAP,
    "strong_gap_doubt": STRONG_GAP_DOUBT,
    "draw_weight": DRAW_WEIGHT,
    "repeat": REPEAT,
    "repeat_weight": REPEAT_WEIGHT,
    "personal_spread": PERSONAL_SPREAD,
    "personal_weight": PERSONAL_WEIGHT,
    "drift": DRIFT,
    "largest_step": LARGEST_STEP,
}

Answer = int  # for the first track: 2 much better, 1 better, 0 draw, -1 worse, -2 much worse


@dataclass(frozen=True)
class Tally:
    """How many times a person gave this answer to this pair."""

    voice: int
    first: int
    second: int
    answer: Answer
    count: int = 1


@dataclass
class Voice:
    """How one person answers: the gap from which a track is "much better", and the one under which none is.

    ``repeat``: from 0, each duel of a pair is a new proof, to 1, it only says again what the first one said.
    """

    strong_gap: float = STRONG_GAP
    draw_gap: float = 0.0
    repeat: float = REPEAT


@dataclass
class TrackRating:
    """``start`` and its doubt come from the previous period; without one, the track starts like all the others."""

    rating: float = START_RATING
    doubt: float = SPREAD
    start: float | None = None
    start_doubt: float | None = None


@dataclass
class Ranking:
    """The ratings of a playlist, changed in place by ``refit`` and ``refit_pair``.

    ``months``: since the starting points were set.
    """

    tracks: dict[int, TrackRating]
    voices: dict[int, Voice] = field(default_factory=dict)
    spread: float = SPREAD
    months: float = 0.0


def refit(ranking: Ranking, tallies: Iterable[Tally], sweeps: int = FULL_SWEEPS) -> None:
    """Every rating, the spread and the habits of each person, from all the duels of the period.

    With several people, each has a rating of their own for each track, around a common one, and the rating of the
    group is the mean of theirs: one voice each, however many duels they played.
    """
    _fit(ranking, tallies, sweeps)


def refit_pair(ranking: Ranking, pair: tuple[int, int], answer: Answer, tallies: Iterable[Tally]) -> None:
    """The two tracks of a duel, from their own duels: what one answer changes until the next full refit.

    Only for someone who ranks alone: in a group, every rating depends on the duels of each person.
    """
    before = [ranking.tracks[track_id].rating for track_id in pair]
    _fit(ranking, tallies, PAIR_SWEEPS, only=pair)
    keep_direction(ranking, pair, answer, before)


def _fit(ranking: Ranking, tallies: Iterable[Tally], sweeps: int, only: tuple[int, int] | None = None) -> None:
    """Calls the part in Rust, which knows a track or a person by their place in a list, and writes what it found.

    ``only``: these tracks alone move, and neither the spread nor the habits.
    """
    tracks, voices = ranking.tracks, ranking.voices
    places = {track_id: place for place, track_id in enumerate(tracks)}
    tallies = [t for t in tallies if t.first in places and t.second in places]
    seats = {voice_id: seat for seat, voice_id in enumerate(dict.fromkeys(t.voice for t in tallies))}
    for voice_id in seats:
        voices.setdefault(voice_id, Voice())
    ratings, habits, ranking.spread = choosy_native.refitted(
        list(tracks.values()),
        [voices[voice_id] for voice_id in seats],
        [(seats[t.voice], places[t.first], places[t.second], t.answer, t.count) for t in tallies],
        spread=ranking.spread,
        months=ranking.months,
        sweeps=sweeps,
        only=only and [places[track_id] for track_id in only],
        settings=SETTINGS,
    )
    for track_id, (rating, doubt) in zip(only or tracks, ratings, strict=True):
        tracks[track_id].rating, tracks[track_id].doubt = rating, doubt
    for voice_id, (strong_gap, draw_gap, repeat) in zip(seats, habits, strict=True):
        voice = voices[voice_id]
        voice.strong_gap, voice.draw_gap, voice.repeat = strong_gap, draw_gap, repeat


def keep_direction(ranking: Ranking, pair: tuple[int, int], answer: Answer, before: Sequence[float]) -> None:
    """The track just preferred does not go down, nor the other one up.

    The calculation may say so, when "better" was expected to be "much better" for instance, but it would look like a
    mistake: that part waits for the next refit.
    """
    for track_id, rating, side in zip(pair, before, (answer, -answer), strict=True):
        track = ranking.tracks[track_id]
        if side * (track.rating - rating) < 0:
            track.rating = rating


def start_period(ranking: Ranking) -> None:
    """The ratings found become the starting points of the next duels; those played so far are put away."""
    for track in ranking.tracks.values():
        track.start, track.start_doubt = track.rating, track.doubt
    ranking.months = 0.0


def are_settled(a: TrackRating, b: TrackRating) -> bool:
    """Whether the duels already say which one is above, almost for sure."""
    return abs(a.rating - b.rating) > SETTLED_FROM * math.hypot(a.doubt, b.doubt)


def are_tied(a: TrackRating, b: TrackRating) -> bool:
    """Whether their ratings are the same or nearly, so that their order is a toss-up."""
    return abs(a.rating - b.rating) <= TIED_WITHIN * math.hypot(a.doubt, b.doubt)


def tie_groups(tracks: Sequence[TrackRating]) -> list[int | None]:
    """For each track, best first: the number of its group of ties, or None when it is alone.

    The closest tracks are put together first, then the groups that they make, as long as all the tracks of a group are
    tied with each other. So the groups are cut where the gaps are wide, and never hold two settled tracks.
    """
    groups: list[list[TrackRating]] = [[track] for track in tracks]
    # The group that follows each one, and the one before, by the place of their first track.
    after, before = list(range(1, len(tracks) + 1)), list(range(-1, len(tracks) - 1))

    def width(above: list[TrackRating], below: list[TrackRating]) -> float:
        """How many points the two would span together, without end when they cannot be."""
        tied = all(are_tied(a, b) for a in above for b in below)
        return above[0].rating - below[-1].rating if tied else math.inf

    # The closest pair first, without looking at all of them each time: a list may have thousands of tracks. A pair
    # whose groups have grown since is no longer one: its sizes tell.
    pairs: list[tuple[float, int, int, int, int]] = []

    def propose(i: int, j: int) -> None:
        if i >= 0 and j < len(tracks) and (points := width(groups[i], groups[j])) < math.inf:
            heappush(pairs, (points, i, j, len(groups[i]), len(groups[j])))

    for i in range(len(tracks) - 1):
        propose(i, i + 1)
    while pairs:
        _, i, j, *sizes = heappop(pairs)
        if sizes != [len(groups[i]), len(groups[j])]:
            continue
        groups[i] += groups[j]
        groups[j] = []
        after[i] = after[j]
        if after[i] < len(tracks):
            before[after[i]] = i
        propose(before[i], i)
        propose(i, after[i])
    numbers: list[int | None] = []
    for group in filter(None, groups):
        numbers += [len(numbers) if len(group) > 1 else None] * len(group)
    return numbers


def rarity(ratings: Sequence[float], doubt: float) -> float:
    """Chance that the first track of an ordinary ranking of this size stands as far ahead as this one.

    ``ratings``: the first track, whose ``doubt`` is given, then the others. They alone give the centre and the spread,
    so that the track cannot hide its own lead. A lead that is common among 100 tracks is rare among 12.
    """
    others = ratings[1:]
    spread = math.sqrt(statistics.variance(others) * (1 + 1 / len(others)) + doubt**2)
    alone = student_tail((ratings[0] - statistics.fmean(others)) / spread, len(others) - 1)
    return 1 - (1 - alone) ** len(ratings)


def standout_one_in(ratings: Sequence[float], doubt: float) -> int | None:
    """How many ordinary rankings it takes to find a first track this far ahead; None when it does not stand out."""
    if len(ratings) < MIN_TRACKS_TO_STAND_OUT:
        return None
    chance = rarity(ratings, doubt)
    return round(1 / max(chance, 0.001)) if chance < STANDOUT_BELOW else None


def count_favourites(tracks: Sequence[TrackRating]) -> int:
    """How many of the first tracks, best first, stand out together from all the others.

    Two favourites hide each other: each one widens the spread that the other is judged by. So the second is judged
    without the first, the third without the first two, as in the test of Rosner (1983). The group ends where the lead
    over what follows is the rarest, and only between two settled tracks.
    """
    found, rarest = 0, FAVOURITES_BELOW
    for place in range(min(MOST_FAVOURITES, int(len(tracks) * FAVOURITES_SHARE))):
        chance = rarity([t.rating for t in tracks[place:]], tracks[place].doubt)
        if chance < rarest and are_settled(tracks[place], tracks[place + 1]):
            found, rarest = place + 1, chance
    return found


def student_tail(t: float, freedom: int) -> float:
    """Chance that a Student variable exceeds t."""
    if t <= 0:
        return 1 - student_tail(-t, freedom) if t < 0 else 0.5
    # The incomplete beta function, seen as an angle: nothing is infinite at its ends. Integrated by Simpson's rule.
    angle, steps = math.atan(math.sqrt(freedom) / t), 100
    total = 0.0
    for k in range(steps + 1):
        total += math.sin(angle * k / steps) ** (freedom - 1) * (1 if k in (0, steps) else 4 if k % 2 else 2)
    beta = math.exp(math.lgamma(freedom / 2) + math.lgamma(0.5) - math.lgamma((freedom + 1) / 2))
    return total * angle / steps / 3 / beta


def sigmoid(x: float) -> float:
    return 1 / (1 + math.exp(-max(-700.0, min(700.0, x))))
