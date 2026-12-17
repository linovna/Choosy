"""Ratings from the duels: Bradley-Terry refitted on the history. Pure functions, without database access.

The listener feels the gap between two ratings with some noise, and an answer says in which interval it fell. The
ratings are those that make all the answers the most likely, each held near its starting point. The reasons, the
measures and what was rejected are in docs/ranking/.

Everything is in points, on the scale of Elo: 400 points ahead is ten wins for one loss.
"""

from __future__ import annotations

import math
import statistics
from collections import Counter, defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field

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

FULL_SWEEPS = 10
# Fewer, and the second track of an even duel would not move as much as the first one.
PAIR_SWEEPS = 5
LARGEST_STEP = 1 / LOGIT

Answer = int  # for the first track: 2 much better, 1 better, 0 draw, -1 worse, -2 much worse
SeenDuel = tuple[int, int, Answer, int, int]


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

    def worth(self, met: int) -> float:
        """What each duel of a pair that met that many times counts for."""
        return 1 / (1 + (met - 1) * self.repeat)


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
    _Fit(ranking, list(tallies)).run(sweeps)


def refit_pair(ranking: Ranking, pair: tuple[int, int], answer: Answer, tallies: Iterable[Tally]) -> None:
    """The two tracks of a duel, from their own duels: what one answer changes until the next full refit.

    Only for someone who ranks alone: in a group, every rating depends on the duels of each person.
    """
    before = [ranking.tracks[track_id].rating for track_id in pair]
    fit = _Fit(ranking, list(tallies))
    for track_id in pair * PAIR_SWEEPS:
        fit.step(track_id)
    fit.write(pair)
    keep_direction(ranking, pair, answer, before)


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


def are_tied(a: TrackRating, b: TrackRating) -> bool:
    """Whether the duels do not yet say which one is above."""
    return abs(a.rating - b.rating) <= 2 * math.hypot(a.doubt, b.doubt)


def tie_groups(tracks: Sequence[TrackRating]) -> list[int | None]:
    """For each track, best first: the number of its group of ties, or None when it is alone.

    A group takes the tracks tied with its first one. Between neighbours, the sign would be everywhere: the duels
    nearly never separate two tracks that follow each other.
    """
    groups: list[int] = []
    first = 0
    for i, track in enumerate(tracks):
        if i and not are_tied(tracks[first], track):
            first = i
        groups.append(first)
    sizes = Counter(groups)
    return [group if sizes[group] > 1 else None for group in groups]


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
    over what follows is the rarest, and never between two tied tracks.
    """
    found, rarest = 0, FAVOURITES_BELOW
    for place in range(min(MOST_FAVOURITES, int(len(tracks) * FAVOURITES_SHARE))):
        chance = rarity([t.rating for t in tracks[place:]], tracks[place].doubt)
        if chance < rarest and not are_tied(tracks[place], tracks[place + 1]):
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


class _Fit:
    """A descent track by track, from the ratings already there."""

    def __init__(self, ranking: Ranking, tallies: list[Tally]) -> None:
        self.ranking = ranking
        self.tallies = [t for t in tallies if t.first in ranking.tracks and t.second in ranking.tracks]
        # How many times each person met each pair.
        self.met: Counter[tuple[int, int, int]] = Counter()
        for t in self.tallies:
            self.met[_pair_of(t)] += t.count
        # (opponent, +1 or -1 to see the duel from this track, answer, count, meetings), by track then by person.
        self.duels: dict[int, dict[int, list[SeenDuel]]] = defaultdict(lambda: defaultdict(list))
        for t in self.tallies:
            met = self.met[_pair_of(t)]
            self.duels[t.first][t.voice].append((t.second, 1, t.answer, t.count, met))
            self.duels[t.second][t.voice].append((t.first, -1, t.answer, t.count, met))
            ranking.voices.setdefault(t.voice, Voice())
        # What each person adds to the common rating of a track. Nobody does for someone who ranks alone.
        self.leanings: dict[int, dict[int, float]] = {t.voice: {} for t in self.tallies}
        self.shared = len(self.leanings) > 1
        self.personal_spread = PERSONAL_SPREAD
        self.common = {track_id: track.rating - START_RATING for track_id, track in ranking.tracks.items()}
        self.doubt2 = {track_id: track.doubt**2 for track_id, track in ranking.tracks.items()}
        self.leaning_doubt2: dict[tuple[int, int], float] = {}

    def run(self, sweeps: int) -> None:
        self._find_draw_gaps()
        for _ in range(sweeps):
            for track_id in self.ranking.tracks:
                self.step(track_id)
            self._fit_spread()
            if self.shared:
                self._fit_personal_spread()
            self._fit_strong_gaps()
            self._fit_repeats()
        self.write(self.ranking.tracks)

    def write(self, track_ids: Iterable[int]) -> None:
        for track_id in track_ids:
            track = self.ranking.tracks[track_id]
            track.rating = START_RATING + self.common[track_id] + self._mean_leaning(track_id)
            track.doubt = math.sqrt(self.doubt2[track_id])

    def step(self, track_id: int) -> None:
        """One Newton step on a track, for the group and for each person at once, the others staying where they are."""
        center, hold = self._held(track_id)
        gradient, curvature = hold * (center - self.common[track_id]), hold
        if not self.shared:
            for voice_id, duels in self.duels[track_id].items():
                slope, bend = self._slope(track_id, voice_id, duels)
                gradient, curvature = gradient + slope, curvature + bend
            self.common[track_id] += _bounded(gradient / curvature)
            self.doubt2[track_id] = 1 / curvature
            return

        own = 1 / self.personal_spread**2
        people = []
        for voice_id, duels in self.duels[track_id].items():
            slope, bend = self._slope(track_id, voice_id, duels)
            leanings = self.leanings[voice_id]
            pull = slope - own * leanings.get(track_id, 0.0)
            people.append((voice_id, leanings, pull, bend))
            # What these duels still say of the common rating, once this person may have a taste of their own.
            gradient += slope - bend * pull / (bend + own)
            curvature += bend * own / (bend + own)
        move = _bounded(gradient / curvature)
        self.common[track_id] += move
        self.doubt2[track_id] = 1 / curvature
        for voice_id, leanings, pull, bend in people:
            leanings[track_id] = leanings.get(track_id, 0.0) + _bounded((pull - bend * move) / (bend + own))
            self.leaning_doubt2[voice_id, track_id] = 1 / (bend + own)

    def _held(self, track_id: int) -> tuple[float, float]:
        """Where a rating is held, and how strongly."""
        track, spread2 = self.ranking.tracks[track_id], self.ranking.spread**2
        if track.start is None or track.start_doubt is None:
            away = self.common[track_id] ** 2 / spread2
            return 0.0, (TAIL_DEGREES + 1) / (TAIL_DEGREES + away) / spread2
        return track.start - START_RATING, 1 / min(track.start_doubt**2 + DRIFT**2 * self.ranking.months, spread2)

    def _slope(self, track_id: int, voice_id: int, duels: list[SeenDuel]) -> tuple[float, float]:
        """Slope and curvature of the likelihood of these answers, along the rating this person gives the track."""
        leanings, common, voice = self.leanings[voice_id], self.common, self.ranking.voices[voice_id]
        strong, margin = voice.strong_gap * LOGIT, voice.draw_gap * LOGIT
        mine = common[track_id] + leanings.get(track_id, 0.0)
        gradient = curvature = 0.0
        for other, side, answer, count, met in duels:
            seen, gap = side * answer, (mine - common[other] - leanings.get(other, 0.0)) * LOGIT
            # sigmoid(gap - low) and sigmoid(gap - high), low and high being the bounds of the gap felt.
            if seen == 0:
                a, b = sigmoid(gap + margin), sigmoid(gap - margin)
            elif seen == 1:
                a, b = sigmoid(gap - margin), sigmoid(gap - strong)
            elif seen == -1:
                a, b = sigmoid(gap + strong), sigmoid(gap + margin)
            else:
                a, b = (sigmoid(gap - strong), 0.0) if seen == 2 else (1.0, sigmoid(gap + strong))
            weight = count * voice.worth(met)
            gradient += weight * (1 - a - b)
            curvature += weight * (a * (1 - a) + b * (1 - b))
        return gradient * LOGIT, curvature * LOGIT**2

    def _mean_leaning(self, track_id: int) -> float:
        """The rating of a group is the mean of those of its members, one voice each."""
        if not self.shared:
            return 0.0
        return sum(leanings.get(track_id, 0.0) for leanings in self.leanings.values()) / len(self.leanings)

    def _find_draw_gaps(self) -> None:
        """From the share of draws of each person, as if their duels were all even: they nearly are."""
        draws: Counter[int] = Counter()
        answers: Counter[int] = Counter()
        for t in self.tallies:
            answers[t.voice] += t.count
            draws[t.voice] += t.count * (t.answer == 0)
        for voice_id in self.leanings:
            voice, share = self.ranking.voices[voice_id], draws[voice_id] / (answers[voice_id] + DRAW_WEIGHT)
            voice.draw_gap = min(2 * math.atanh(share) / LOGIT, voice.strong_gap / 2)

    def _fit_spread(self) -> None:
        total, spread2 = 0.0, self.ranking.spread**2
        for track_id, common in self.common.items():
            weight = (TAIL_DEGREES + 1) / (TAIL_DEGREES + common**2 / spread2)
            total += weight * (common**2 + self.doubt2[track_id])
        self.ranking.spread = math.sqrt((SPREAD_WEIGHT * SPREAD**2 + total) / (SPREAD_WEIGHT + len(self.common)))

    def _fit_personal_spread(self) -> None:
        total = sum(
            self.leanings[voice_id][track_id] ** 2 + doubt2
            for (voice_id, track_id), doubt2 in self.leaning_doubt2.items()
        )
        known = PERSONAL_WEIGHT * PERSONAL_SPREAD**2
        self.personal_spread = math.sqrt((known + total) / (PERSONAL_WEIGHT + len(self.leaning_doubt2)))

    def _fit_strong_gaps(self) -> None:
        """One Newton step for each person towards what their "much better" most likely means."""
        held = 1 / STRONG_GAP_DOUBT**2
        score = {i: -math.log(self.ranking.voices[i].strong_gap / STRONG_GAP) * held for i in self.leanings}
        weight = dict.fromkeys(score, held)
        for t in self.tallies:
            if not t.answer:
                continue
            voice, leanings = self.ranking.voices[t.voice], self.leanings[t.voice]
            mine = [self.common[i] + leanings.get(i, 0.0) for i in (t.first, t.second)]
            gap, strong = (mine[0] - mine[1]) * LOGIT * (1 if t.answer > 0 else -1), voice.strong_gap * LOGIT
            far = sigmoid(gap - strong)
            if abs(t.answer) == 2:
                slope = (far - 1) * strong
                bend = far * (1 - far) * strong**2 - slope
            else:
                slope = far * (1 - far) / max(sigmoid(gap - voice.draw_gap * LOGIT) - far, 1e-12) * strong
                bend = slope**2 + slope * ((1 - 2 * far) * strong - 1)
            count = t.count * voice.worth(self.met[_pair_of(t)])
            score[t.voice] += count * slope
            # The real curvature: a smaller one makes the steps too long, and the gap then swings without ever settling.
            weight[t.voice] += count * max(bend, slope**2)
        for voice_id in score:
            step = max(-0.3, min(0.3, score[voice_id] / weight[voice_id]))
            self.ranking.voices[voice_id].strong_gap *= math.exp(step)

    def _fit_repeats(self) -> None:
        """From how much more often each person answers a pair the same way than the gap alone would explain."""
        wins: dict[tuple[int, int, int], list[int]] = defaultdict(lambda: [0, 0])
        for t in self.tallies:
            if t.answer and self.met[_pair_of(t)] > 1:
                wins[_pair_of(t)][(t.answer > 0) == (t.first < t.second)] += t.count
        seen = dict.fromkeys(self.leanings, REPEAT * REPEAT_WEIGHT)
        most = dict.fromkeys(self.leanings, float(REPEAT_WEIGHT))
        for (voice_id, low, high), (lost, won) in wins.items():
            duels = won + lost
            if duels < 2:
                continue
            leanings = self.leanings[voice_id]
            gap = self.common[low] + leanings.get(low, 0.0) - self.common[high] - leanings.get(high, 0.0)
            chance = sigmoid(gap * LOGIT)
            by_luck = chance**2 + (1 - chance) ** 2
            agreed = (math.comb(won, 2) + math.comb(lost, 2)) / math.comb(duels, 2)
            seen[voice_id] += (duels - 1) * (agreed - by_luck)
            most[voice_id] += (duels - 1) * (1 - by_luck)
        for voice_id in seen:
            self.ranking.voices[voice_id].repeat = max(0.0, min(1.0, seen[voice_id] / most[voice_id]))


def _pair_of(tally: Tally) -> tuple[int, int, int]:
    """The person and the pair, whichever side each track was on."""
    return tally.voice, min(tally.first, tally.second), max(tally.first, tally.second)


def _bounded(step: float) -> float:
    return max(-LARGEST_STEP, min(LARGEST_STEP, step))
