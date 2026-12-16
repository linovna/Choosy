"""Which way of ranking is best over the whole life of a playlist?

Three regimes are measured on the same runs: the first answers (are the tracks that are far apart already in
order?), about ten duels per track (are the ratings on the right scale, and how far from the hidden ones?) and
forty duels per track (the order reached, and the pairs that still swap from one generation to the next).

Readers, choosers and the simulated listener come from simulations.strong. This module adds the other families:
tournament tables, a spectral reader, sorting procedures, other ways to choose a duel, a prior whose spread is
fitted, piles made by hand before the duels, and listeners who are more or less sure of themselves.

    DATABASE_URL=sqlite:// python -m simulations.regimes --help
"""

from __future__ import annotations

import argparse
import copy
import json
import math
import random
import statistics
from collections import Counter
from collections.abc import Callable, Generator
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from itertools import combinations

from simulations.convergence import LOGIT, Pair, balanced_close, hidden_ratings, top_overlap
from simulations.strong import ALGORITHMS as STRONG
from simulations.strong import (
    Algorithm,
    Bayesian,
    Duel,
    Elo,
    Fitted,
    Glicko,
    Quota,
    Reader,
    StrongListener,
    app,
    balanced,
    expected_information,
    hidden_tastes,
    informative,
    interval,
    push,
    random_pairs,
    sigmoid,
)

SHAPES = ("narrow", "wide", "favourites", "uneven")
TAP_NOISE = math.pi / math.sqrt(3) / LOGIT / math.sqrt(2)  # a track felt alone: a duel compares two such feelings


# --- Playlists and listeners ---


def tastes(size: int, shape: str, rng: random.Random) -> list[float]:
    """The spreads of the earlier studies, and "uneven": track 0 far above the rest, a sixth of the tracks equal."""
    if shape != "uneven":
        return hidden_tastes(size, shape, rng)
    hidden = hidden_ratings(size, "narrow", rng)
    hidden[0] = 1800.0
    for track in range(1, 1 + size // 6):
        hidden[track] = rng.gauss(1000, 10)
    return hidden


class Listener(StrongListener):
    """doubt: how wide the noise felt is (2: twice as hesitant). lapse: share of the answers given at random."""

    def __init__(self, hidden: list[float], rng: random.Random, doubt: float = 1.0, lapse: float = 0.0, **habits):
        super().__init__(hidden, rng, **habits)
        self.doubt, self.lapse = doubt, lapse

    def noise(self) -> float:
        return self.doubt * super().noise()

    def answer(self, a: int, b: int, strong_allowed: bool) -> int:
        if self.lapse and self.rng.random() < self.lapse:
            return self.rng.choice((1, -1))
        return super().answer(a, b, strong_allowed)


def taps(hidden: list[float], rng: random.Random, noise: float, levels: int) -> list[int]:
    """Each track put by hand into one of `levels` piles of equal size, from how it feels alone."""
    felt = [h + rng.gauss(0, noise * TAP_NOISE) for h in hidden]
    piles = [0] * len(felt)
    for rank, track in enumerate(sorted(range(len(felt)), key=felt.__getitem__)):
        piles[track] = rank * levels // len(felt)
    return piles


# --- Readers ---


class WinShare(Reader):
    """The table of a tournament: the share of its duels that a track won."""

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.won = [0.0] * size

    def learn(self, duel: Duel) -> None:
        score = 1.0 if duel.answer > 0 else 0.5 if duel.answer == 0 else 0.0
        self.won[duel.first] += score
        self.won[duel.second] += 1 - score
        super().learn(duel)

    def skills(self) -> list[float]:
        return [math.log((w + 0.5) / (n - w + 0.5)) for w, n in zip(self.won, self.played, strict=True)]


class RankCentrality(Reader):
    """Negahban, Oh and Shah: where a walk that keeps moving to a track that beat the current one spends its time."""

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.wins: Counter[Pair] = Counter()  # (winner, loser)
        self.weight = [1 / size] * size

    def learn(self, duel: Duel) -> None:
        if duel.answer:
            self.wins[(duel.first, duel.second) if duel.answer > 0 else (duel.second, duel.first)] += 1
        super().learn(duel)

    def skills(self) -> list[float]:
        met = {(min(p), max(p)) for p in self.wins}
        degree = max(Counter(t for pair in met for t in pair).values(), default=1)
        moves = []  # (from, to, probability): towards the winner, one extra win each way so that no track traps
        for a, b in met:
            a_won, b_won = self.wins[a, b] + 1, self.wins[b, a] + 1
            moves.append((a, b, b_won / (a_won + b_won) / degree))
            moves.append((b, a, a_won / (a_won + b_won) / degree))
        weight = self.weight
        for _ in range(100):
            after = [0.98 * w + 0.02 / self.size for w in weight]  # a rare jump anywhere ties the pieces together
            for start, end, probability in moves:
                flow = 0.98 * weight[start] * probability
                after[start] -= flow
                after[end] += flow
            weight = after
        self.weight = weight
        return [math.log(w * self.size) for w in weight]

    def skills_now(self) -> list[float]:
        return [math.log(w * self.size) for w in self.weight]


class Spread(Fitted):
    """Bradley-Terry whose prior is fitted too: how spread out the tastes of this listener are.

    The skills are held around their centres by a normal law. Its variance becomes the mean of what the fit finds,
    square of the skill plus doubt left, `weight` imaginary tracks holding it at the default spread.
    """

    def __init__(self, size: int, weight: float = 5.0, **options: float | bool | None) -> None:
        super().__init__(size, **options)  # type: ignore[arg-type]
        self.first, self.weight = self.prior, weight

    def update(self, sweeps: int = 30) -> None:
        for _ in range(sweeps):
            super().update(1)
            total = sum((s - c) ** 2 + v for s, c, v in zip(self.skill, self.center, self.variance, strict=True))
            self.prior = (self.weight + self.size) / (self.weight / self.first + total)


class Heavy(Spread):
    """The same with a Student law, four degrees of freedom: a track far from all the others is held less."""

    DEGREES = 4.0

    def held(self, track: int) -> float:
        away = self.prior * (self.skill[track] - self.center[track]) ** 2
        return self.prior * (self.DEGREES + 1) / (self.DEGREES + away)

    def update(self, sweeps: int = 30) -> None:
        for _ in range(sweeps):
            Fitted.update(self, 1)
            total = sum(
                self.held(i) / self.prior * ((self.skill[i] - self.center[i]) ** 2 + self.variance[i])
                for i in range(self.size)
            )
            self.prior = (self.weight + self.size) / (self.weight / self.first + total)


class Tied(Spread):
    """Reads a draw as "closer than `margin` points" and a win as "further apart than that", as Rao and Kupper do.

    Without it a draw is read as a win and a loss between two tracks of the same rating: an exact tie.
    """

    def __init__(self, size: int, margin: float, **options: float | bool | None) -> None:
        super().__init__(size, **options)
        self.margin = margin * LOGIT

    def bounds(self, duel: Duel) -> tuple[float, float, float]:
        return *interval(duel.answer, self.threshold, duel.strong_allowed, self.margin), 1.0


class Local(Spread):
    """What a server can afford: an answer refits its two tracks only, and every track once in `period` answers."""

    def __init__(self, size: int, period: int, **options: float | bool | None) -> None:
        super().__init__(size, **options)
        self.period = period

    def learn(self, duel: Duel) -> None:
        self.duels.append(duel)
        self.met[duel.first].append((duel.second, 1.0, duel))
        self.met[duel.second].append((duel.first, -1.0, duel))
        Reader.learn(self, duel)
        if len(self.duels) % self.period == 0:
            super().update(sweeps=10)
        else:
            for track in (duel.first, duel.second) * 2:
                self.step(track)

    def update(self, sweeps: int = 30) -> None:
        """Reading the ranking does not refit it: the ratings shown are those the server holds."""


class LocalHeavy(Local, Heavy):
    """The same with the Student law of Heavy."""


class Floored(Glicko):
    """The shrinking step, which never goes below the step of an Elo with this K-factor."""

    def __init__(self, size: int, floor: float) -> None:
        super().__init__(size, from_played=True)
        self.floor = floor * LOGIT

    def variances(self) -> list[float]:
        return [max(self.floor, variance) for variance in super().variances()]


class Anchored(Fitted):
    """Bradley-Terry held by imaginary duels instead of a normal law: each track won and lost `duels` times
    against an average one. The pull stops growing far from the centre, so a track that wins everything can leave.
    """

    def __init__(self, size: int, duels: float = 1.0, **options: float | bool | None) -> None:
        super().__init__(size, **options)  # type: ignore[arg-type]
        self.anchor = duels

    def update(self, sweeps: int = 30) -> None:
        skill = self.skill
        for _ in range(sweeps):
            for i, duels in enumerate(self.met):
                above = sigmoid(skill[i] - self.center[i])
                gradient, curvature = self.anchor * (1 - 2 * above), 2 * self.anchor * above * (1 - above)
                for other, side, duel in duels:
                    low, high, weight = self.bounds(duel)
                    slope, bend = push(side * (skill[i] - skill[other]), low, high)
                    gradient += weight * side * slope
                    curvature += weight * bend
                skill[i] += max(-1.0, min(1.0, gradient / curvature))
                self.variance[i] = 1 / curvature
            if self.fit_threshold:
                self.update_threshold()


class Shadow(Reader):
    """The duels are chosen with one reader and the ranking is read by another: same duels, other reading."""

    def __init__(self, driver: Reader, shown: Reader) -> None:
        super().__init__(driver.size)
        self.driver, self.shown, self.threshold = driver, shown, driver.threshold

    def learn(self, duel: Duel) -> None:
        self.driver.learn(duel)
        self.shown.learn(duel)
        super().learn(duel)

    def skills(self) -> list[float]:
        return self.shown.skills()

    def skills_now(self) -> list[float]:
        return self.driver.skills_now()

    def variances(self) -> list[float]:
        return self.driver.variances()


# --- Choosers ---


def closest(algorithm: Algorithm, rng: random.Random) -> Pair:
    """balanced, but meeting the same track again costs nothing."""
    return balanced_close(algorithm.session(), rng, repeat_cost=0.0)


def within(points: float, share: float = 1.0) -> Callable[[Algorithm, random.Random], Pair]:
    """balanced, except that a `share` of the duels take any opponent rated within `points`, not the closest."""

    def chooser(algorithm: Algorithm, rng: random.Random) -> Pair:
        if rng.random() >= share:
            return balanced(algorithm, rng)
        reader = algorithm.reader
        skills = reader.skills_now()
        seed = min(range(reader.size), key=lambda t: (reader.played[t], rng.random()))
        near = [o for o in range(reader.size) if o != seed and abs(skills[o] - skills[seed]) <= points * LOGIT]
        if not near:
            return balanced(algorithm, rng)
        return seed, min(near, key=lambda o: (algorithm.met(seed, o), rng.random()))

    return chooser


def far_from(points: float, share: float, top: bool = False) -> Callable[[Algorithm, random.Random], Pair]:
    """balanced, except that a `share` of the duels set a track against one rated about `points` away.

    Such a duel says little about the order and a lot about the scale: its information on the spread of the
    playlist grows as gap squared times p (1 - p), largest near 400 points. top: these duels start from the least
    played of the best fifth, and look below it.
    """

    def chooser(algorithm: Algorithm, rng: random.Random) -> Pair:
        if rng.random() >= share:
            return balanced(algorithm, rng)
        reader = algorithm.reader
        skills = reader.skills_now()
        tracks = range(reader.size)
        if top:
            tracks = sorted(tracks, key=skills.__getitem__)[-max(2, reader.size // 5) :]  # type: ignore[assignment]
        seed = min(tracks, key=lambda t: (reader.played[t], rng.random()))

        def cost(other: int) -> tuple[float, float]:
            gap = skills[seed] - skills[other]
            away = abs((gap if top else abs(gap)) - points * LOGIT)
            return away + 100 * LOGIT * algorithm.met(seed, other), rng.random()

        return seed, min((o for o in range(reader.size) if o != seed), key=cost)

    return chooser


def favourites(boost: float) -> Callable[[Algorithm, random.Random], Pair]:
    """balanced, except that the best fifth of the tracks, by the ratings so far, play `boost` times as often."""

    def chooser(algorithm: Algorithm, rng: random.Random) -> Pair:
        reader = algorithm.reader
        skills = reader.skills_now()
        top = set(sorted(range(reader.size), key=skills.__getitem__)[-max(2, reader.size // 5) :])
        seed = min(range(reader.size), key=lambda t: (reader.played[t] / (boost if t in top else 1.0), rng.random()))

        def cost(other: int) -> tuple[float, float]:
            return abs(skills[seed] - skills[other]) + 100 * LOGIT * algorithm.met(seed, other), rng.random()

        return seed, min((o for o in range(reader.size) if o != seed), key=cost)

    return chooser


class Swiss:
    """Rounds in which every track plays once, against the closest rating that it has not met yet."""

    def __init__(self) -> None:
        self.round: list[Pair] = []

    def __call__(self, algorithm: Algorithm, rng: random.Random) -> Pair:
        if not self.round:
            skills = algorithm.reader.skills_now()
            waiting = sorted(range(len(skills)), key=lambda t: (skills[t], rng.random()))
            while len(waiting) > 1:
                track = waiting.pop(0)
                other = next((o for o in waiting if not algorithm.met(track, o)), waiting[0])
                waiting.remove(other)
                self.round.append((track, other))
            rng.shuffle(self.round)
        return self.round.pop()


def thompson(algorithm: Algorithm, rng: random.Random) -> Pair:
    """The track with the fewest duels meets the closest one in a random draw of what the skills could be."""
    reader = algorithm.reader
    drawn = [rng.gauss(s, math.sqrt(v)) for s, v in zip(reader.skills_now(), reader.variances(), strict=True)]
    seed = min(range(reader.size), key=lambda t: (reader.played[t], rng.random()))
    others = (t for t in range(reader.size) if t != seed)
    return seed, min(others, key=lambda o: abs(drawn[seed] - drawn[o]) + 100 * LOGIT * algorithm.met(seed, o))


def most_informative(algorithm: Algorithm, rng: random.Random) -> Pair:
    """Of all the pairs, the one whose answer should teach the most: the tracks do not take turns."""
    reader = algorithm.reader
    skills, variances = reader.skills_now(), reader.variances()
    pairs = combinations(range(reader.size), 2)
    return max(pairs, key=lambda p: (expected_information(algorithm, *p, skills, variances), rng.random()))


class Sorting(Algorithm):
    """The duels of a sorting procedure, started again when it ends. The reader reads them like any other duel."""

    def __init__(self, reader: Reader, procedure: Callable[[int, random.Random], Generator[Pair, bool, None]]) -> None:
        super().__init__(reader, self.next_pair)
        self.procedure = procedure
        self.steps: Generator[Pair, bool, None] | None = None
        self.pair: Pair = (0, 1)

    def next_pair(self, algorithm: Algorithm, rng: random.Random) -> Pair:
        if self.steps is None:
            self.steps = self.procedure(self.reader.size, rng)
            self.pair = next(self.steps)
        return self.pair

    def learn(self, duel: Duel) -> None:
        super().learn(duel)
        assert self.steps is not None
        try:
            self.pair = self.steps.send(duel.answer > 0)
        except StopIteration:
            self.steps = None


def quicksort(size: int, rng: random.Random) -> Generator[Pair, bool, None]:
    """Every track of a group against one of them, then the same in the two groups made, the large groups first."""
    groups = [rng.sample(range(size), size)]
    while groups:
        pivot, *group = groups.pop(0)
        below: list[int] = []
        above: list[int] = []
        for track in group:
            (above if (yield track, pivot) else below).append(track)
        groups += [g for g in (below, above) if len(g) > 1]


def merge_sort(size: int, rng: random.Random) -> Generator[Pair, bool, None]:
    """Sorted runs merged two by two, each duel between the weakest tracks left in two runs."""
    runs = [[track] for track in rng.sample(range(size), size)]
    while len(runs) > 1:
        merged = []
        for left, right in zip(runs[::2], runs[1::2], strict=False):
            out = []
            while left and right:
                out.append(right.pop(0) if (yield left[0], right[0]) else left.pop(0))
            merged.append(out + left + right)
        runs = merged + runs[len(runs) - len(runs) % 2 :]


class Piles(Algorithm):
    """One tap per track first, into piles of equal size, then duels. A pile is only a starting belief."""

    levels = 3

    def __init__(self, reader: Fitted, chooser: Callable[[Algorithm, random.Random], Pair]) -> None:
        super().__init__(reader, chooser)
        self.tapped = 0

    def tap(self, pile: int) -> None:
        """Piles 0 to levels - 1. With three piles the centres are 200 points apart."""
        reader: Fitted = self.reader  # type: ignore[assignment]
        centre = 207 * LOGIT * statistics.NormalDist().inv_cdf((pile + 0.5) / self.levels)
        reader.center[self.tapped] = reader.skill[self.tapped] = centre
        self.tapped += 1


def fitted(size: int) -> Fitted:
    return Fitted(size, fit_threshold=True)


ALGORITHMS: dict[str, Callable[[int], Algorithm]] = {
    # The application, and the proposal of the study on strong choices
    "app": STRONG["app"],
    "fitted + balanced": lambda n: Algorithm(fitted(n), balanced),
    # The same duels, read otherwise
    "same duels, elo": lambda n: Algorithm(Shadow(fitted(n), Elo(n)), balanced),
    "same duels, shrinking step": lambda n: Algorithm(Shadow(fitted(n), Glicko(n, from_played=True)), balanced),
    "same duels, win share": lambda n: Algorithm(Shadow(fitted(n), WinShare(n)), balanced),
    "same duels, rank centrality": lambda n: Algorithm(Shadow(fitted(n), RankCentrality(n)), balanced),
    "same duels, bayesian": lambda n: Algorithm(Shadow(fitted(n), Bayesian(n)), balanced),
    "same duels, fitted spread": lambda n: Algorithm(Shadow(fitted(n), Spread(n, fit_threshold=True)), balanced),
    # Readers that keep no history, choosing their own duels
    "elo + balanced": STRONG["elo + balanced"],
    "shrinking step + balanced": STRONG["glicko from played + balanced"],
    "win share + swiss": lambda n: Algorithm(WinShare(n), Swiss()),
    # Other ways to choose the duels that Bradley-Terry reads
    "fitted + app": lambda n: Algorithm(fitted(n), app),
    "fitted + random": lambda n: Algorithm(fitted(n), random_pairs),
    "fitted + closest": lambda n: Algorithm(fitted(n), closest),
    "fitted + within 100": lambda n: Algorithm(fitted(n), within(100)),
    "fitted + within 300": lambda n: Algorithm(fitted(n), within(300)),
    "fitted + swiss": lambda n: Algorithm(fitted(n), Swiss()),
    "fitted + thompson": lambda n: Algorithm(fitted(n), thompson),
    "fitted + informative": lambda n: Algorithm(fitted(n), informative),
    "fitted + most informative": lambda n: Algorithm(fitted(n), most_informative),
    "bayesian + connecting": STRONG["bayesian + connecting"],
    "quicksort, fitted": lambda n: Sorting(fitted(n), quicksort),
    "merge sort, fitted": lambda n: Sorting(fitted(n), merge_sort),
    # Other priors: a spread fitted with the ratings, imaginary duels against an average track
    "fitted spread + balanced": lambda n: Algorithm(Spread(n, fit_threshold=True), balanced),
    "anchored + balanced": lambda n: Algorithm(Anchored(n, fit_threshold=True), balanced),
    "fitted spread 25 + balanced": lambda n: Algorithm(Spread(n, weight=25.0, fit_threshold=True), balanced),
    "heavy tail + balanced": lambda n: Algorithm(Heavy(n, fit_threshold=True), balanced),
    # Duels that are not close: for the scale, and for the favourites
    "fitted spread + far 400": lambda n: Algorithm(Spread(n, fit_threshold=True), far_from(400, 0.2)),
    "fitted spread + far 400, half": lambda n: Algorithm(Spread(n, fit_threshold=True), far_from(400, 0.5)),
    "fitted spread + top": lambda n: Algorithm(Spread(n, fit_threshold=True), far_from(0, 0.2, top=True)),
    "fitted spread + top far 400": lambda n: Algorithm(Spread(n, fit_threshold=True), far_from(400, 0.2, top=True)),
    "fitted spread + favourites x1.5": lambda n: Algorithm(Spread(n, fit_threshold=True), favourites(1.5)),
    "fitted spread + favourites x2": lambda n: Algorithm(Spread(n, fit_threshold=True), favourites(2.0)),
    "heavy tail + favourites x1.5": lambda n: Algorithm(Heavy(n, fit_threshold=True), favourites(1.5)),
    "fitted spread + most informative": lambda n: Algorithm(Spread(n, fit_threshold=True), most_informative),
    "fitted spread, draws within 75 + balanced": lambda n: Algorithm(Tied(n, 75.0, fit_threshold=True), balanced),
    "fitted spread + app": lambda n: Algorithm(Spread(n, fit_threshold=True), app),
    # What a server can afford
    "local, refit each generation": lambda n: Algorithm(Local(n, n // 2, fit_threshold=True), balanced),
    "local, refit every 4 generations": lambda n: Algorithm(Local(n, 2 * n, fit_threshold=True), balanced),
    "heavy tail, local, refit each generation": lambda n: Algorithm(
        LocalHeavy(n, n // 2, fit_threshold=True), balanced
    ),
    "heavy tail, local + favourites x1.5": lambda n: Algorithm(
        LocalHeavy(n, n // 2, fit_threshold=True), favourites(1.5)
    ),
    "shrinking step, floor 16 + balanced": lambda n: Algorithm(Floored(n, 16.0), balanced),
    # Piles made by hand before the duels
    "piles, fitted + balanced": lambda n: Piles(Fitted(n, prior_sd=200.0, fit_threshold=True), balanced),
    "piles, fitted spread + balanced": lambda n: Piles(Spread(n, prior_sd=200.0, fit_threshold=True), balanced),
}


# --- Measures ---


def measures(found: list[float], truth: list[float], before: list[float] | None = None) -> dict[str, float]:
    """What a ranking is worth. `before`: the ratings one generation earlier, to count the pairs that swapped.

    order: share of the pairs in the right order. far: the same among the pairs further apart than the standard
    deviation of the playlist. third: tracks in the right third. top: best fifth found. slope: 1 when the ratings
    are as spread out as the hidden ones. match: 1 when the gaps between tracks are the hidden ones up to one
    factor. points: typical distance to the hidden rating, in Elo points; the typical error on the gap between two
    tracks is that times sqrt(2 n / (n - 1)). error: the same in standard deviations of the playlist.
    """
    size, spread = len(found), statistics.pstdev(truth)
    right = far = far_right = swapped = 0.0
    for i, j in combinations(range(size), 2):
        gap, real = found[i] - found[j], truth[i] - truth[j]
        score = 1.0 if gap * real > 0 else 0.5 if gap * real == 0 else 0.0
        right += score
        if abs(real) > spread:
            far += 1
            far_right += score
        if before is not None and gap * (before[i] - before[j]) < 0:
            swapped += 1

    def thirds(values: list[float]) -> list[int]:
        out = [0] * size
        for rank, track in enumerate(sorted(range(size), key=values.__getitem__)):
            out[track] = rank * 3 // size
        return out

    mean_found, mean_truth = statistics.fmean(found), statistics.fmean(truth)
    centred = [(f - mean_found, t - mean_truth) for f, t in zip(found, truth, strict=True)]
    pairs = math.comb(size, 2)
    return {
        "order": right / pairs,
        "far": far_right / max(far, 1),
        "third": statistics.fmean(a == b for a, b in zip(thirds(found), thirds(truth), strict=True)),
        "top": top_overlap(found, truth, top=max(3, size // 5)),
        "slope": sum(f * t for f, t in centred) / sum(t * t for _, t in centred),
        "match": statistics.correlation(found, truth) if len(set(found)) > 1 else 0.0,
        "points": (points := math.sqrt(statistics.fmean((f - t) ** 2 for f, t in centred))),
        "error": points / spread,
        "swapped": swapped / pairs,
    }


def doubts(reader: Reader, found: list[float], truth: list[float]) -> dict[str, float]:
    """Is the reader's own doubt honest? A pair is settled when its gap exceeds two standard deviations of doubt.

    covered: share of the hidden gaps within two standard deviations of the gap found. settled: share of the pairs
    settled. unsettled wrong: share of the pairs in the wrong order that the reader did not call settled.
    """
    source = getattr(reader, "shown", reader)
    variances = source.variances()
    inside = settled = wrong = wrong_settled = 0
    for i, j in combinations(range(len(found)), 2):
        doubt = 2 * math.sqrt(source.gap_variance(i, j, variances)) / LOGIT
        gap, real = found[i] - found[j], truth[i] - truth[j]
        inside += abs(gap - real) <= doubt
        settled += abs(gap) > doubt
        wrong += gap * real < 0
        wrong_settled += gap * real < 0 and abs(gap) > doubt
    pairs = math.comb(len(found), 2)
    return {
        "covered": inside / pairs,
        "settled": settled / pairs,
        "settled right": 1 - wrong_settled / max(settled, 1),
    }


def settled_spread(k: float) -> float:
    """Noise that an Elo rating keeps for ever with a constant K, in points.

    Elo is a gradient step of LOGIT * K on the log-likelihood of each duel. Near the hidden ratings, a step pulls
    the error back by its curvature h and adds a noise of variance h: the variance settles at LOGIT * K / 2 in
    logits, whatever h.
    """
    return math.sqrt(k / (2 * LOGIT))


# --- Runs and report ---

EARLY = (0.2, 0.4, 0.6, 0.8, 1.2, 1.4, 1.6, 1.8)  # generations at which the first answers are also read


def follow(
    name: str,
    seed: int,
    size: int = 50,
    generations: int = 10,
    shape: str = "narrow",
    share: float = 0.0,
    start: float = 0.0,
    doubt: float = 1.0,
    lapse: float = 0.0,
    tap_noise: float = 1.0,
    levels: int = 3,
    **habits: float | str,
) -> dict[str, list[float]]:
    """One playlist. A generation is size / 2 answers; `marks` gives the generations at which each list was read.

    The hidden ratings are divided by `doubt` before any comparison: a listener twice as hesitant has, for the
    model, tastes half as spread out.
    """
    hidden = tastes(size, shape, random.Random(f"hidden-{seed}"))
    truth = [h / doubt for h in hidden]
    judge = Listener(hidden, random.Random(f"listener-{seed}"), doubt, lapse, share=share, **habits)  # type: ignore[arg-type]
    rng = random.Random(f"matchmaking-{seed}")
    algorithm = ALGORITHMS[name](size)
    quota = Quota(share, start)
    piles: list[int] = []
    if isinstance(algorithm, Piles):
        algorithm.levels = levels
        noise = 0.0 if judge.mood == "perfect" else tap_noise * doubt
        piles = taps(hidden, random.Random(f"piles-{seed}"), noise, levels)
    early = {round(g * size / 2): g for g in EARLY if g < generations}
    run: dict[str, list[float]] = {"marks": [], "strong": []}
    before: list[float] | None = None
    strong = 0
    for answers in range(1, generations * (size // 2) + 1):
        if answers <= len(piles):
            algorithm.tap(piles[answers - 1])  # type: ignore[attr-defined]
        else:
            allowed = quota.allowed()
            a, b = algorithm.choose(rng, allowed)
            answer = judge.answer(a, b, allowed)
            quota.after(answer)
            strong += abs(answer) == 2
            algorithm.learn(Duel(a, b, answer, allowed))
        whole = answers % (size // 2) == 0
        if not whole and answers not in early:
            continue
        reader = algorithm.reader if whole else copy.deepcopy(algorithm.reader)  # a reading must not change the run
        found = reader.ratings()
        run["marks"].append(answers / (size // 2) if whole else early[answers])
        for key, value in measures(found, truth, before if whole else None).items():
            run.setdefault(key, []).append(value)
        if shape == "uneven":
            run.setdefault("lead", []).append((found[0] - max(found[1:])) / (truth[0] - max(truth[1:])))
            run.setdefault("ahead", []).append(found[0] - statistics.fmean(found[1:]))
            run.setdefault("pack", []).append(statistics.pstdev(found[1 : 1 + size // 6]))
        if whole:
            for key, value in doubts(reader, found, truth).items():
                run.setdefault(key, []).append(value)
            run["strong"].append(strong)
            before = found
    played, ranks = algorithm.reader.played, sorted(range(size), key=truth.__getitem__, reverse=True)
    tenths = [[played[t] for t in ranks[size * d // 10 : size * (d + 1) // 10]] for d in range(10)]
    run["tenths"] = [statistics.fmean(tenth) / (statistics.fmean(played) or 1) for tenth in tenths]  # best tenth first
    return run


def at(curve: list[float], marks: list[float], generation: float) -> float:
    return curve[marks.index(generation)]


def measure(name: str, seeds: range, pool: ProcessPoolExecutor, **setting: float | str) -> dict[str, list[float]]:
    """Mean of every list over the seeds; "margin": the 95% margin on the order."""
    runs = list(pool.map(partial(follow, name, **setting), seeds))  # type: ignore[arg-type]
    mean = {key: [statistics.fmean(step) for step in zip(*(r[key] for r in runs), strict=True)] for key in runs[0]}
    deviations = [statistics.stdev(step) for step in zip(*(r["order"] for r in runs), strict=True)]
    mean["margin"] = [1.96 * d / math.sqrt(len(runs)) for d in deviations]
    return mean


def main() -> None:
    parser = argparse.ArgumentParser(description="First answers, right scores, long run: one table per setting")
    parser.add_argument("--algorithms", nargs="+", choices=ALGORITHMS, default=list(ALGORITHMS))
    parser.add_argument("--sizes", type=int, nargs="+", default=[50])
    parser.add_argument("--shapes", nargs="+", choices=SHAPES, default=["narrow", "wide"])
    parser.add_argument("--moods", nargs="+", choices=["noisy", "steady", "perfect"], default=["noisy"])
    parser.add_argument("--doubts", type=float, nargs="+", default=[1.0], help="2: a listener twice as hesitant")
    parser.add_argument("--lapses", type=float, nargs="+", default=[0.0], help="share of answers given at random")
    parser.add_argument("--shares", type=float, nargs="+", default=[0.0], help="strong choices earned per duel")
    parser.add_argument("--stocks", type=float, nargs="+", default=[0.0], help="strong choices at first, per track")
    parser.add_argument("--tap-noise", type=float, default=1.0, help="noise of a tap, a duel's being 1")
    parser.add_argument("--levels", type=int, default=3, help="number of piles")
    parser.add_argument("--generations", type=int, default=10)
    parser.add_argument("--runs", type=int, default=100)
    parser.add_argument("--first-seed", type=int, default=0, help="1000 and above: seeds kept for tuning")
    parser.add_argument("--json", help="also write every curve to this file")
    args = parser.parse_args()
    seeds = range(args.first_seed, args.first_seed + args.runs)
    last, middle = args.generations, min(10, args.generations)
    out = []
    settings = [
        {"size": size, "shape": shape, "mood": mood, "doubt": doubt, "lapse": lapse, "share": share, "stock": stock}
        for size in args.sizes
        for shape in args.shapes
        for mood in args.moods
        for doubt in args.doubts
        for lapse in args.lapses
        for share in args.shares
        for stock in args.stocks
    ]
    with ProcessPoolExecutor() as pool:
        for setting in settings:
            print("\n## " + ", ".join(f"{key} {value}" for key, value in setting.items()) + "\n")
            head = ["order 0.4", "order 1", "order 2", "far 2", "third 2", f"error {middle}", f"slope {middle}"]
            head += [f"order {last}", "swapped", "covered", "±"]
            print("| algorithm | " + " | ".join(head) + " |")
            print("|" + "---|" * (len(head) + 1))
            options = {k: v for k, v in setting.items() if k != "stock"}
            options |= {"start": round(setting["stock"] * setting["size"]), "generations": args.generations}  # type: ignore[operator]
            options |= {"tap_noise": args.tap_noise, "levels": args.levels}
            for name in args.algorithms:
                mean = measure(name, seeds, pool, **options)  # type: ignore[arg-type]
                marks = mean["marks"]
                late = mean["swapped"][-max(1, last // 4) :]
                cells = [f"{at(mean['order'], marks, g):.1%}" for g in (0.4, 1, 2)]
                cells += [f"{at(mean['far'], marks, 2):.1%}", f"{at(mean['third'], marks, 2):.0%}"]
                cells += [f"{at(mean['error'], marks, middle):.2f}", f"{at(mean['slope'], marks, middle):.2f}"]
                cells += [f"{mean['order'][-1]:.1%}", f"{statistics.fmean(late):.2%}", f"{mean['covered'][-1]:.0%}"]
                cells += [f"{max(mean['margin']):.1%}"]
                print(f"| {name} | " + " | ".join(cells) + " |", flush=True)
                out.append({**setting, "algorithm": name, **mean})
    if args.json:
        with open(args.json, "w") as file:
            json.dump(out, file)


if __name__ == "__main__":
    main()
