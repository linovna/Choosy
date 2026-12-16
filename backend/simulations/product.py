"""What the ranking needs beyond one listener and one evening.

One subcommand per question:

    drift      tastes that move with the months: which reader keeps following them?
    group      several people ranking one playlist, with very unequal numbers of duels
    standout   is the best track abnormally far ahead, in an album of 12 tracks as in a playlist of 100?
    catalogue  one ranking over many albums: what the duels between albums change
    habits     a listener who favours the track heard first, or who hardly knows the bottom of the playlist
    cost       the time of a refit, per answer and from scratch

    DATABASE_URL=sqlite:// python -m simulations.product drift
"""

from __future__ import annotations

import argparse
import copy
import math
import random
import statistics
import time
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import partial

from app.services.elo_service import EloService, EloUpdateInput
from simulations.convergence import LOGIT, START_RATING, Pair
from simulations.regimes import Floored, Heavy, Listener, Spread, measures, tastes
from simulations.strong import INF, PRIOR_SD, Algorithm, Duel, Elo, Glicko, Quota, Reader, app, balanced, push, sigmoid

Game = tuple[int, int, int]  # who answered, the track preferred, the other one


def play(algorithm: Algorithm, judge: Listener, rng: random.Random, answers: int, quota: Quota, when: float = 0.0):
    for _ in range(answers):
        allowed = quota.allowed()
        a, b = algorithm.choose(rng, allowed)
        answer = judge.answer(a, b, allowed)
        quota.after(answer)
        algorithm.learn(Dated(a, b, answer, allowed, when))


def read(reader: Reader) -> list[float]:
    """The ratings a reader would show now. Reading must not change the run."""
    return copy.deepcopy(reader).ratings()


def rms(values: list[float]) -> float:
    return math.sqrt(statistics.fmean(v * v for v in values))


def centred(values: list[float]) -> list[float]:
    mean = statistics.fmean(values)
    return [v - mean for v in values]


# --- drift: tastes that move ---


@dataclass(frozen=True)
class Dated(Duel):
    when: float = 0.0  # month of the answer


class Fading(Spread):
    """Bradley-Terry in which an answer counts half as much every `half_life` months."""

    def __init__(self, size: int, half_life: float) -> None:
        super().__init__(size)
        self.half_life, self.now = half_life, 0.0

    def bounds(self, duel: Duel) -> tuple[float, float, float]:
        low, high, weight = super().bounds(duel)
        return low, high, weight * 0.5 ** ((self.now - duel.when) / self.half_life)  # type: ignore[attr-defined]


class Checkpointed(Spread):
    """Rating periods, as Glickman's: every `period` months the ratings found become the starting point of the next
    fit, as sure as the doubt left on them says, and the duels played before are put away. Until the next
    checkpoint, the doubt on a starting point grows by `drift` points a month.
    """

    def __init__(self, size: int, period: float, drift: float) -> None:
        super().__init__(size)
        self.period, self.drift, self.since = period, (drift * LOGIT) ** 2, 0.0
        self.kept: list[float] | None = None  # the doubt on each starting point, once there is a checkpoint

    def held(self, track: int) -> float:
        return self.prior if self.kept is None else 1 / (self.kept[track] + self.drift * self.since)

    def wait(self, months: float) -> None:
        if self.since + months > self.period:  # the checkpoint is taken before the wait, which then adds its doubt
            self.update()
            self.center, self.kept, self.since = list(self.skill), list(self.variance), 0.0
            self.duels, self.met = [], [[] for _ in range(self.size)]
        self.since += months


class Restless(Glicko):
    """Glicko as chess servers run it: the doubt on a rating grows back with time, `drift` points per month."""

    def __init__(self, size: int, drift: float) -> None:
        super().__init__(size)
        self.drift, self.now = (drift * LOGIT) ** 2, 0.0

    def wait(self, months: float) -> None:
        ceiling = (PRIOR_SD * LOGIT) ** 2
        self.variance = [min(ceiling, variance + self.drift * months) for variance in self.variance]


FOLLOWERS: dict[str, Callable[[int], Algorithm]] = {
    "app": lambda n: Algorithm(Elo(n), app),
    "elo, K 32": lambda n: Algorithm(Elo(n), balanced),
    "shrinking step": lambda n: Algorithm(Glicko(n, from_played=True), balanced),
    "shrinking step, floor 10": lambda n: Algorithm(Floored(n, 10.0), balanced),
    "shrinking step, floor 16": lambda n: Algorithm(Floored(n, 16.0), balanced),
    "shrinking step, floor 24": lambda n: Algorithm(Floored(n, 24.0), balanced),
    "doubt grows 10 a month": lambda n: Algorithm(Restless(n, 10.0), balanced),
    "doubt grows 20 a month": lambda n: Algorithm(Restless(n, 20.0), balanced),
    "refit, whole history": lambda n: Algorithm(Spread(n), balanced),
    "refit, half-life 24 months": lambda n: Algorithm(Fading(n, 24.0), balanced),
    "refit, half-life 12 months": lambda n: Algorithm(Fading(n, 12.0), balanced),
    "refit, half-life 6 months": lambda n: Algorithm(Fading(n, 6.0), balanced),
    "refit, checkpoint every 6 months": lambda n: Algorithm(Checkpointed(n, 6.0, 15.0), balanced),
    "refit, checkpoint every 12 months": lambda n: Algorithm(Checkpointed(n, 12.0, 15.0), balanced),
    "refit, checkpoint every 12 months, doubt 30": lambda n: Algorithm(Checkpointed(n, 12.0, 30.0), balanced),
}


def drift(
    name: str,
    seed: int,
    size: int = 50,
    rate: float = 20.0,
    months: int = 24,
    pace: float = 1.0,
    first: int = 10,
    jump: float = 0.0,
    away: int = 0,
    strong: bool = False,
) -> dict[str, list[float]]:
    """A first sort of `first` duels per track, then `pace` duels per track every month.

    Each month every taste moves by a normal step of `rate` points. jump: after the first sort, a tenth of the
    tracks also move by that many points at once, up or down; "moved" is the error left on these tracks.
    away: the listener plays nothing for that many months after the first sort, while the tastes keep moving.
    Lists start at the end of the first sort, then one value per month played. "scale" is the share of the real
    spread found: the slope of the ratings found on the hidden ones. Binary duels, unless `strong`: then strong
    choices are always allowed, and the readers that can fit what they mean do.
    """
    hidden = tastes(size, "narrow", random.Random(f"hidden-{seed}"))
    moves = random.Random(f"drift-{seed}")
    judge = Listener(hidden, random.Random(f"listener-{seed}"), habit="threshold" if strong else "never")
    rng = random.Random(f"matchmaking-{seed}")
    algorithm, quota = FOLLOWERS[name](size), Quota(1.0, 1.0) if strong else Quota(0.0, 0.0)
    reader = algorithm.reader
    if strong and hasattr(reader, "fit_threshold"):
        reader.fit_threshold = True
    moved = moves.sample(range(size), size // 10)
    run: dict[str, list[float]] = {"points": [], "order": [], "moved": [], "scale": []}
    for month in range(months + 1):
        if month:
            for track in range(size):
                hidden[track] += moves.gauss(0, rate)
            if month == 1:
                for track in moved:
                    hidden[track] += jump * moves.choice((1, -1))
                for track in range(size if away else 0):
                    hidden[track] += moves.gauss(0, rate * math.sqrt(away))
            if isinstance(reader, Restless | Checkpointed):
                reader.wait(1 + (away if month == 1 else 0))
            reader.now = month + away  # type: ignore[attr-defined]
        play(algorithm, judge, rng, round((pace if month else first) * size / 2), quota, month + (away if month else 0))
        found = read(reader)
        worth = measures(found, hidden)
        errors = [f - h for f, h in zip(centred(found), centred(hidden), strict=True)]
        run["points"].append(worth["points"])
        run["order"].append(worth["order"])
        run["moved"].append(rms([errors[track] for track in moved]))
        run["scale"].append(worth["slope"])
    return run


# --- group: several people, one ranking ---


def tally(games: list[Game], weights: list[float] | None = None) -> dict[Pair, list[float]]:
    """Per pair of tracks, lower id first: the weight of the wins of each. The order of the duels is lost."""
    wins: dict[Pair, list[float]] = defaultdict(lambda: [0.0, 0.0])
    for index, (_, winner, loser) in enumerate(games):
        wins[min(winner, loser), max(winner, loser)][winner > loser] += weights[index] if weights else 1.0
    return wins


def fit(size: int, wins: dict[Pair, list[float]], prior_sd: float = PRIOR_SD, anchor: float = 0.0) -> list[float]:
    """Bradley-Terry on a tally: the most likely ratings, in points around the starting rating.

    The ratings are held by a normal law of `prior_sd` points or, if `anchor` is set, by that many wins and as
    many losses of each track against a track that stays at the starting rating. A sweep costs one term per pair
    of tracks that met, however many duels they played.
    """
    met: list[list[tuple[int, float, float]]] = [[] for _ in range(size)]
    for (a, b), (won_a, won_b) in wins.items():
        met[a].append((b, won_a, won_b))
        met[b].append((a, won_b, won_a))
    hold, skill = 1 / (prior_sd * LOGIT) ** 2, [0.0] * size
    for _ in range(500):
        largest = 0.0
        for i, others in enumerate(met):
            if anchor:
                above = sigmoid(skill[i])
                gradient, curvature = anchor * (1 - 2 * above), 2 * anchor * above * (1 - above)
            else:
                gradient, curvature = -hold * skill[i], hold
            for other, won, lost in others:
                expected = sigmoid(skill[i] - skill[other])
                gradient += won - (won + lost) * expected
                curvature += (won + lost) * expected * (1 - expected)
            step = max(-1.0, min(1.0, gradient / curvature))
            skill[i] += step
            largest = max(largest, abs(step))
        if largest < 1e-7:
            break
    return [START_RATING + s / LOGIT for s in skill]


def one_after_the_other(size: int, games: list[Game]) -> list[float]:
    """The application today: one Elo that every duel moves, whoever plays it."""
    points, played = [START_RATING] * size, [0] * size
    for _, winner, loser in games:
        update = EloService.update_ratings(
            EloUpdateInput(points[winner], points[loser], played[winner], played[loser], "A")
        )
        points[winner], points[loser] = update.rating_a_after, update.rating_b_after
        played[winner] += 1
        played[loser] += 1
    return points


def pooled(size: int, games: list[Game]) -> list[float]:
    """One Bradley-Terry on every duel: the order of the duels no longer counts, their number still does."""
    return fit(size, tally(games))


def capped(size: int, games: list[Game], cap: float = 5.0, anchor: float = 1.0) -> list[float]:
    """The proposal of docs/todo.md: a duel of someone who already judged both tracks many times weighs less.

    Weight min(1, cap / sqrt(n(u, a) n(u, b))), n(u, t) being the duels of the person on the track. The weights
    are scaled back so that their sum is the number of duels.
    """
    count: dict[tuple[int, int], int] = defaultdict(int)
    for who, winner, loser in games:
        count[who, winner] += 1
        count[who, loser] += 1
    weights = [min(1.0, cap / math.sqrt(count[who, a] * count[who, b])) for who, a, b in games]
    scale = len(games) / sum(weights)
    return fit(size, tally(games, [w * scale for w in weights]), anchor=anchor)


def voices(size: int, games: list[Game], members: int, personal_sd: float = 150.0, fit_sd: bool = True) -> list[float]:
    """Each person has their own rating of each track, around a common one; the group's is the mean of them all.

    Two levels of Bradley-Terry: the common ratings are held near the start by the usual normal law, and what one
    person adds to a track by a normal law of `personal_sd` points, refitted like the spread of a playlist. Someone
    with few duels on a track stays near the common rating; someone with many has a rating of their own, which
    counts as one voice among `members`, however many duels it took.
    """
    theirs: dict[tuple[int, int], list[tuple[int, float]]] = defaultdict(list)
    for who, winner, loser in games:
        theirs[who, winner].append((loser, 1.0))
        theirs[who, loser].append((winner, -1.0))
    judged: list[list[int]] = [[] for _ in range(size)]
    for who, track in theirs:
        judged[track].append(who)
    hold, first = 1 / (PRIOR_SD * LOGIT) ** 2, 1 / (personal_sd * LOGIT) ** 2
    own, common, extra = first, [0.0] * size, dict.fromkeys(theirs, 0.0)
    doubt = dict.fromkeys(theirs, 1 / own)

    def slope(who: int, track: int) -> tuple[float, float]:
        gradient = curvature = 0.0
        mine = common[track] + extra[who, track]
        for other, side in theirs[who, track]:
            expected = sigmoid(side * (mine - common[other] - extra[who, other]))
            gradient += side * (1 - expected)
            curvature += expected * (1 - expected)
        return gradient, curvature

    for _ in range(400):
        largest = 0.0
        for who, track in theirs:
            gradient, curvature = slope(who, track)
            step = (gradient - own * extra[who, track]) / (curvature + own)
            extra[who, track] += max(-1.0, min(1.0, step))
            doubt[who, track] = 1 / (curvature + own)
            largest = max(largest, abs(step))
        for track in range(size):
            gradient, curvature = -hold * common[track], hold
            for who in judged[track]:
                more = slope(who, track)
                gradient, curvature = gradient + more[0], curvature + more[1]
            step = max(-1.0, min(1.0, gradient / curvature))
            common[track] += step
            largest = max(largest, abs(step))
            # Raising the common rating and lowering every personal one as much changes no answer: only the two
            # laws choose between them, and that choice is exact.
            shift = (own * sum(extra[who, track] for who in judged[track]) - hold * common[track]) / (
                hold + own * len(judged[track])
            )
            common[track] += shift
            for who in judged[track]:
                extra[who, track] -= shift
        if fit_sd:
            total = sum(extra[key] ** 2 + doubt[key] for key in theirs)
            own = (5 + len(theirs)) / (5 / first + total)
        if largest < 1e-6:
            break
    return [START_RATING + (common[t] + sum(extra[who, t] for who in judged[t]) / members) / LOGIT for t in range(size)]


WAYS: dict[str, Callable[[int, list[Game], int], list[float]]] = {
    "elo, duel after duel": lambda size, games, members: one_after_the_other(size, games),
    "one fit, every duel the same": lambda size, games, members: pooled(size, games),
    "capped weights (todo)": lambda size, games, members: capped(size, games),
    "one voice each": voices,
}


def answers_of(who: int, taste: list[float], count: int, rng: random.Random) -> list[Game]:
    """Duels between random pairs, answered with the noise of the Elo model."""
    games = []
    for _ in range(count):
        a, b = rng.sample(range(len(taste)), 2)
        a_wins = rng.random() < sigmoid((taste[a] - taste[b]) * LOGIT)
        games.append((who, a, b) if a_wins else (who, b, a))
    return games


def lead(found: list[float]) -> float:
    return found[0] - statistics.fmean(found[1:])


def lean(found: list[float], taste: list[float]) -> float:
    """How much of a taste the ratings found carry: 1 all of it, 0 none, -1 its opposite."""
    return statistics.covariance(found, taste) / statistics.variance(taste)


def group(way: str, seed: int) -> dict[str, float]:
    """The cases of docs/todo.md, on 12 tracks, then a group of six on 30 tracks. One value per case."""
    rng = random.Random(f"group-{seed}")
    rank = WAYS[way]
    out: dict[str, float] = {}

    taste = [rng.gauss(0, 200) for _ in range(12)]
    other = [-t for t in taste]
    for many, few in ((300, 60), (200, 20), (200, 3)):
        games = answers_of(0, taste, many, rng) + answers_of(1, other, few, rng)
        rng.shuffle(games)
        out[f"opposite {many}/{few}"] = lean(rank(12, games, 2), taste)
    alone = answers_of(0, taste, 200, rng)
    after = alone + answers_of(1, other, 3, rng)
    before, now = rank(12, alone, 1), rank(12, after, 2)
    out["newcomer"] = max(abs(a - b) for a, b in zip(now, before, strict=True))

    ahead = [400.0] + [0.0] * 11
    for people in (5, 20, 100):
        games = [game for who in range(people) for game in answers_of(who, ahead, 3, rng)]
        out[f"crowd {people}"] = lead(rank(12, games, people))
    for duels in (100, 300):
        out[f"alone {duels}"] = lead(rank(12, answers_of(0, ahead, duels, rng), 1))

    for personal in (0.0, 150.0):
        shared = [rng.gauss(0, 200) for _ in range(30)]
        tastes_ = [[s + rng.gauss(0, personal) for s in shared] for _ in range(6)]
        games = []
        for who, duels in enumerate((600, 200, 60, 20, 6, 6)):
            games += answers_of(who, tastes_[who], duels, rng)
        rng.shuffle(games)
        truth = [statistics.fmean(t[track] for t in tastes_) for track in range(30)]
        found = rank(30, games, 6)
        errors = [f - t for f, t in zip(centred(found), centred(truth), strict=True)]
        out[f"six people, points, own {personal:.0f}"] = rms(errors)
        out[f"six people, order, own {personal:.0f}"] = measures(found, truth)["order"]
        if personal:
            out["six people, pull"] = lean(errors, [a - t for a, t in zip(tastes_[0], truth, strict=True)])
    return out


# --- standout: a track abnormally far ahead ---


def student_tail(t: float, freedom: int) -> float:
    """Chance that a Student variable exceeds t."""
    if t <= 0:
        return 1 - student_tail(-t, freedom) if t < 0 else 0.5
    x, a = freedom / (freedom + t * t), freedom / 2
    steps = 400
    total = 0.0
    for k in range(steps + 1):  # Simpson's rule for the incomplete beta function, from 0 to x
        u = x * k / steps
        value = u ** (a - 1) / math.sqrt(1 - u) if u else (1.0 if a == 1 else 0.0)
        total += value * (1 if k in (0, steps) else 4 if k % 2 else 2)
    beta = math.exp(math.lgamma(a) + math.lgamma(0.5) - math.lgamma(a + 0.5))
    return 0.5 * total * x / steps / 3 / beta


def surprise(ratings: list[float], doubts: list[float], track: int) -> float:
    """Chance that the best track of an ordinary playlist of this size stands as far ahead as this one.

    The other tracks give the centre and the spread, so that the track cannot hide its own lead; the doubt on its
    rating widens the spread. A lead that is common in a playlist of 100 tracks is rare in an album of 12: the
    chance is that of the best of `len(ratings)` draws.
    """
    others = [r for t, r in enumerate(ratings) if t != track]
    spread = math.sqrt(statistics.variance(others) * (1 + 1 / len(others)) + doubts[track] ** 2)
    alone = student_tail((ratings[track] - statistics.fmean(others)) / spread, len(others) - 1)
    return 1 - (1 - alone) ** len(ratings)


def standout(seed: int, size: int = 12, ahead: float = 0.0, duels: int = 10, name: str = "heavy") -> dict[str, float]:
    """One playlist of normal tastes, 200 points of spread. ahead: track 0 is put that many spreads above the mean.

    true gap, gap: from the best track to the mean of the others, hidden and found, in points.
    naive: the best track is more than two spreads of the ratings found above their mean.
    flagged: its surprise is below 5%.
    """
    tastes_ = random.Random(f"hidden-{seed}-{size}")
    hidden = [tastes_.gauss(1000, 200) for _ in range(size)]
    if ahead:
        hidden[0] = statistics.fmean(hidden[1:]) + ahead * statistics.pstdev(hidden[1:])
    judge = Listener(hidden, random.Random(f"listener-{seed}"))
    readers = {"heavy": lambda: Heavy(size, fit_threshold=True), "spread": lambda: Spread(size, fit_threshold=True)}
    algorithm = Algorithm(Elo(size), app) if name == "app" else Algorithm(readers[name](), balanced)
    quota = Quota(0.0, 0.0) if name == "app" else Quota(0.2, size // 5)
    play(algorithm, judge, random.Random(f"matchmaking-{seed}"), duels * size // 2, quota)
    reader = copy.deepcopy(algorithm.reader)
    found = reader.ratings()
    best = max(range(size), key=found.__getitem__)
    others = [f for t, f in enumerate(found) if t != best]
    top = max(range(size), key=hidden.__getitem__)
    doubts = [math.sqrt(v) / LOGIT for v in reader.variances()]
    return {
        "true gap": hidden[top] - statistics.fmean(h for t, h in enumerate(hidden) if t != top),
        "gap": found[best] - statistics.fmean(others),
        "naive": float(found[best] - statistics.fmean(found) > 2 * statistics.pstdev(found)),
        "flagged": float(surprise(found, doubts, best) < 0.05),
    }


# --- catalogue: one ranking over many albums ---


def catalogue(seed: int, across: int = 0, albums: int = 20, tracks: int = 12, inside: int = 10) -> dict[str, float]:
    """Albums whose levels differ, ranked by duels inside each album and `across` duels per album between albums.

    Every answer follows one common taste. levels: error on the mean rating of an album, in points.
    between: share of the pairs of tracks from two different albums in the right order.
    """
    rng = random.Random(f"catalogue-{seed}")
    size = albums * tracks
    level = [rng.gauss(0, 200) for _ in range(albums)]
    truth = [level[t // tracks] + rng.gauss(0, 150) for t in range(size)]
    games: list[Game] = []
    for album in range(albums):
        for _ in range(inside * tracks // 2):
            a, b = rng.sample(range(album * tracks, (album + 1) * tracks), 2)
            games.append((0, a, b) if rng.random() < sigmoid((truth[a] - truth[b]) * LOGIT) else (0, b, a))
        for _ in range(across):
            a = rng.randrange(album * tracks, (album + 1) * tracks)
            b = (a + rng.randrange(tracks, size)) % size  # a track of another album
            games.append((0, a, b) if rng.random() < sigmoid((truth[a] - truth[b]) * LOGIT) else (0, b, a))
    reader = Spread(size)
    for _, winner, loser in games:
        duel = Duel(winner, loser, 1, False)
        reader.duels.append(duel)
        reader.met[winner].append((loser, 1.0, duel))
        reader.met[loser].append((winner, -1.0, duel))
    # Two levels, or the law that holds each track near the middle would also hold every album there: the tracks
    # of an album are held around its level, and the levels around the starting rating.
    skill, hold = reader.skill, 1 / (PRIOR_SD * LOGIT) ** 2
    for _ in range(80):
        reader.update(sweeps=1)
        for album in range(albums):  # one Newton step on the level of an album: its tracks move together
            mine = range(album * tracks, (album + 1) * tracks)
            gradient, curvature = -hold * statistics.fmean(skill[t] for t in mine), hold
            for track in mine:
                for other, side, _duel in reader.met[track]:
                    if other // tracks != album:
                        slope, bend = push(side * (skill[track] - skill[other]), 0.0, INF)
                        gradient += side * slope
                        curvature += bend
            for track in mine:
                skill[track] += gradient / curvature
            level_found = statistics.fmean(skill[t] for t in mine)
            for track in mine:
                reader.center[track] = level_found
    found = [START_RATING + s / LOGIT for s in skill]

    def means(values: list[float]) -> list[float]:
        return centred([statistics.fmean(values[a * tracks : (a + 1) * tracks]) for a in range(albums)])

    right = pairs = 0
    for a in range(size):
        for b in range(a + 1, size):
            if a // tracks != b // tracks:
                pairs += 1
                right += (found[a] - found[b]) * (truth[a] - truth[b]) > 0
    worth = measures(found, truth)
    return {
        "levels": rms([f - t for f, t in zip(means(found), means(truth), strict=True)]),
        "between": right / pairs,
        "order": worth["order"],
        "points": worth["points"],
    }


# --- habits: what a listener does that the model does not know ---


class Swayed(Listener):
    """first: points added to one track of each duel, the first of the pair ("seed") or either one ("coin").
    unsure: the noise felt is that many times wider on the worst track, one on the better half, linear between.
    """

    def __init__(self, hidden: list[float], rng: random.Random, first: float = 0.0, side: str = "coin", unsure=1.0):
        super().__init__(hidden, rng)
        self.first, self.side = first * LOGIT, side
        ranks = sorted(range(len(hidden)), key=hidden.__getitem__)
        half = len(hidden) / 2
        self.vague = [1.0] * len(hidden)
        for place, track in enumerate(ranks):
            self.vague[track] = 1 + (unsure - 1) * max(0.0, 1 - place / half)

    def felt(self, a: int, b: int) -> float:
        vague = math.sqrt((self.vague[a] ** 2 + self.vague[b] ** 2) / 2)
        favoured = 1 if self.side == "seed" or self.rng.random() < 0.5 else -1
        return (self.hidden[a] - self.hidden[b]) * LOGIT + vague * self.noise() + favoured * self.first


def habits(seed: int, name: str = "spread", duels: int = 10, size: int = 50, **habit: float | str) -> dict[str, float]:
    """order, points: the whole playlist. bottom, top: how spread out the ratings found are in each half, 1 being
    the hidden spread; "order" of each half: the pairs inside it."""
    hidden = tastes(size, "narrow", random.Random(f"hidden-{seed}"))
    judge = Swayed(hidden, random.Random(f"listener-{seed}"), **habit)  # type: ignore[arg-type]
    if name == "app":
        algorithm, quota = Algorithm(Elo(size), app), Quota(0.0, 0.0)
    else:
        algorithm, quota = Algorithm(Spread(size, fit_threshold=True), balanced), Quota(0.2, size // 5)
    play(algorithm, judge, random.Random(f"matchmaking-{seed}"), duels * size // 2, quota)
    found = read(algorithm.reader)
    ranks = sorted(range(size), key=hidden.__getitem__)
    out = {key: measures(found, hidden)[key] for key in ("order", "points")}
    for part, tracks in (("bottom", ranks[: size // 2]), ("top", ranks[size // 2 :])):
        worth = measures([found[t] for t in tracks], [hidden[t] for t in tracks])
        out[part], out[f"{part} order"] = worth["slope"], worth["order"]
    return out


# --- cost: the time of a refit ---


def cost(size: int, duels: int) -> dict[str, float]:
    """Milliseconds, in pure Python, on a history of random close duels with strong choices.

    answer: what one answer costs when every track is refitted (three sweeps). two tracks: when only its two
    tracks are. scratch: every rating again from nothing. tally: the same from one count per pair of tracks.
    """
    rng = random.Random(0)
    hidden = [rng.gauss(0, 200) for _ in range(size)]
    reader = Spread(size, fit_threshold=True)
    games: list[Game] = []
    for _ in range(duels):
        a = rng.randrange(size)
        b = min((o for o in rng.sample(range(size), 8) if o != a), key=lambda o: abs(hidden[o] - hidden[a]))
        felt = (hidden[a] - hidden[b]) * LOGIT + math.log(1 / rng.random() - 1)
        duel = Duel(a, b, (2 if abs(felt) > 400 * LOGIT else 1) * (1 if felt > 0 else -1), True)
        games.append((0, a, b) if felt > 0 else (0, b, a))
        reader.duels.append(duel)
        reader.met[a].append((b, 1.0, duel))
        reader.met[b].append((a, -1.0, duel))

    def clock(work: Callable[[], object], times: int = 1) -> float:
        start = time.perf_counter()
        for _ in range(times):
            work()
        return (time.perf_counter() - start) * 1000 / times

    cold = copy.deepcopy(reader)
    scratch = clock(lambda: cold.update(sweeps=60))
    reader.update(sweeps=60)
    wins = tally(games)
    return {
        "answer": clock(lambda: reader.update(sweeps=3)),
        "two tracks": clock(lambda: [reader.step(t) for t in (0, 1, 0, 1)], 20),
        "scratch": scratch,
        "tally": clock(lambda: fit(size, wins)),
        "pairs": len(wins),
    }


# --- tables ---


def mean_of(runs: list[dict]) -> dict:
    out = {}
    for key, first in runs[0].items():
        if isinstance(first, list):
            out[key] = [statistics.fmean(step) for step in zip(*(r[key] for r in runs), strict=True)]
        else:
            out[key] = statistics.fmean(r[key] for r in runs)
    return out


def table(title: str, head: list[str], rows: list[tuple[str, list[str]]]) -> None:
    print(f"\n## {title}\n\n| | " + " | ".join(head) + " |\n|" + "---|" * (len(head) + 1))
    for name, cells in rows:
        print(f"| {name} | " + " | ".join(cells) + " |", flush=True)


def cells(run: dict, **formats: str) -> list[str]:
    return [format(run[key.replace("_", " ")], spec) for key, spec in formats.items()]


HABITS: dict[str, dict[str, float | str]] = {
    "none": {},
    "first heard +50, coin": {"first": 50.0},
    "first heard +100, coin": {"first": 100.0},
    "first heard +200, coin": {"first": 200.0},
    "first of the pair +100": {"first": 100.0, "side": "seed"},
    "first of the pair +200": {"first": 200.0, "side": "seed"},
    "bottom twice as vague": {"unsure": 2.0},
    "bottom four times as vague": {"unsure": 4.0},
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Drift, groups, standouts, catalogue, habits, cost")
    parser.add_argument("question", choices=["drift", "group", "standout", "catalogue", "habits", "cost"])
    parser.add_argument("--runs", type=int, default=40)
    args = parser.parse_args()
    seeds = range(args.runs)
    with ProcessPoolExecutor() as pool:

        def mean(work: Callable[..., dict], *fixed: object, **setting: object) -> dict:
            return mean_of(list(pool.map(partial(work, *fixed, **setting), seeds)))

        if args.question == "drift":
            head = ["first sort", "6 months", "12 months", "24 months", "second year"]
            for rate in (0.0, 10.0, 20.0, 40.0):
                rows = []
                for name in FOLLOWERS:
                    run = mean(drift, name, rate=rate)["points"]
                    months = [run[0], run[6], run[12], run[24], statistics.fmean(run[13:])]
                    rows.append((name, [f"{points:.0f}" for points in months]))
                table(
                    f"tastes move by {rate:.0f} points a month: distance to the hidden ratings, in points", head, rows
                )
            rows = []
            for name in FOLLOWERS:
                run = mean(drift, name, rate=0.0, jump=300.0)["moved"]
                rows.append((name, [f"{run[month]:.0f}" for month in (0, 1, 2, 5, 10, 20)]))
            head = ["before", "1 month", "2", "5", "10", "20"]
            table("a tenth of the tracks move by 300 points at once: error left on them, in points", head, rows)
        elif args.question == "group":
            results = {way: mean(group, way) for way in WAYS}
            rows = []
            for case in next(iter(results.values())):
                values = [results[way][case] for way in WAYS]
                rows.append((case, [f"{v:.2f}" if abs(v) < 2 else f"{v:.0f}" for v in values]))
            table("several people, one ranking", list(WAYS), rows)
        elif args.question == "standout":
            head = ["hidden gap", "gap found", "two spreads above", "surprise < 5%"]
            for name in ("app", "spread"):
                rows = []
                for size in (12, 30, 100):
                    for ahead in (0.0, 2.5, 3.5, 5.0):
                        run = mean(standout, size=size, ahead=ahead, duels=20, name=name)
                        case = f"one track {ahead:.1f} spreads ahead" if ahead else "ordinary"
                        found = cells(run, true_gap=".0f", gap=".0f", naive=".0%", flagged=".0%")
                        rows.append((f"{size} tracks, {case}", found))
                table(f"the best track after 20 duels per track, {name}", head, rows)
        elif args.question == "catalogue":
            rows = []
            for across in (0, 1, 2, 5, 10, 20, 50):
                run = mean(catalogue, across=across)
                theory = f"{2 / LOGIT / math.sqrt(2 * across):.0f}" if across else "-"
                found = cells(run, levels=".0f", between=".1%", order=".1%", points=".0f")
                rows.append((f"{across} duels between albums, per album", [found[0], theory, *found[1:]]))
            head = ["error on album levels", "2 / (LOGIT sqrt(m))", "pairs between albums", "all pairs", "points"]
            table("20 albums of 12 tracks", head, rows)
        elif args.question == "habits":
            head = ["order", "points", "top spread", "bottom spread", "top order", "bottom order"]
            for name in ("app", "spread"):
                rows = []
                for label, habit in HABITS.items():
                    run = mean(habits, name=name, duels=10, **habit)
                    formats = {"order": ".1%", "points": ".0f", "top": ".2f", "bottom": ".2f"}
                    rows.append((label, cells(run, **formats, top_order=".1%", bottom_order=".1%")))
                table(f"{name}, 10 duels per track", head, rows)
        else:
            head = ["one answer, its two tracks", "one answer, every track", "from scratch", "from a tally", "pairs"]
            rows = []
            for size, duels in ((50, 1000), (200, 4000), (200, 50000)):
                run = cost(size, duels)
                times = cells(run, two_tracks=".2f", answer=".1f", scratch=".0f", tally=".0f", pairs=".0f")
                rows.append((f"{size} tracks, {duels} duels", times))
            table("milliseconds, pure Python", head, rows)


if __name__ == "__main__":
    main()
