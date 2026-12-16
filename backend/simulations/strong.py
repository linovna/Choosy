"""Duels with four answers: a strong win or a strong loss says that the gap felt between two tracks is large.

Every answer is read as an interval on the gap felt, first track minus second: a win says "between 0 and the
threshold", a strong win "above the threshold", a win given when no strong choice was left "above 0". One formula
then serves the Elo, Bradley-Terry and Bayesian readers, and a draw is the interval around 0.

An algorithm is a reader (ratings from the answers) and a chooser (the next duel). The results are in
docs/ranking-study.md ("Strong choices").

    DATABASE_URL=sqlite:// python -m simulations.strong --runs 400 --shares 0 0.1 0.2 1
"""

from __future__ import annotations

import argparse
import bisect
import json
import math
import random
import statistics
from collections import Counter, deque
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import partial

from app.services.elo_service import EloService, EloUpdateInput
from simulations.convergence import (
    LOGIT,
    RECENT_WINDOW,
    SPREADS,
    START_RATING,
    Pair,
    Session,
    balanced_close,
    current,
    hidden_ratings,
    order_accuracy,
    top_overlap,
)
from simulations.early import tiers

INF = math.inf
PRIOR_SD = 300.0
THRESHOLD = 400.0  # gap, in Elo points, that the readers take a strong choice to mean, unless they learn it


@dataclass(frozen=True)
class Duel:
    first: int
    second: int
    answer: int  # for the first track: 2 strong win, 1 win, 0 draw, -1 loss, -2 strong loss
    strong_allowed: bool  # False when the quota of strong choices was spent


# --- The model: what an answer says about the gap ---


def sigmoid(x: float) -> float:
    if x < -700:
        return 0.0
    return 1.0 / (1.0 + math.exp(-x)) if x < 700 else 1.0


def interval(answer: int, threshold: float, strong_allowed: bool, margin: float = 0.0) -> tuple[float, float]:
    """Bounds on the gap felt, in logits. `margin` is the half-width of a draw."""
    if answer == 0:
        return -margin, margin
    low, high = (threshold, INF) if abs(answer) == 2 else (margin, threshold if strong_allowed else INF)
    return (low, high) if answer > 0 else (-high, -low)


def push(gap: float, low: float, high: float) -> tuple[float, float]:
    """Slope and curvature of the log-probability of an answer, at this gap between the two ratings.

    The probability is sigmoid(gap - low) - sigmoid(gap - high). For a plain win without strong choices, the slope
    is 1 - expected score: Elo.
    """
    a, b = sigmoid(gap - low), sigmoid(gap - high)
    return 1 - a - b, a * (1 - a) + b * (1 - b)


def information(gap: float, threshold: float, strong_allowed: bool = True) -> float:
    """Fisher information on the gap carried by one answer. At most 1/4 without strong choices, 5/16 with them."""
    b = sigmoid(gap)
    if not strong_allowed:
        return b * (1 - b)
    a, c = sigmoid(gap - threshold), sigmoid(gap + threshold)
    return a * (1 - a) ** 2 + (b - a) * (1 - a - b) ** 2 + (c - b) * (1 - b - c) ** 2 + (1 - c) * c**2


# --- The playlist, the listener and the quota ---


def hidden_tastes(size: int, spread: str, rng: random.Random) -> list[float]:
    """The spreads of the binary study, and "favourites": a fifth of the tracks stand 350 points above the rest."""
    if spread != "favourites":
        return hidden_ratings(size, spread, rng)
    return [rng.gauss(1280, 110) if i < size // 5 else rng.gauss(930, 140) for i in rng.sample(range(size), size)]


class Quota:
    """Strong choices left: `start` at first, then one more every 1 / share duels. share=0: binary duels."""

    def __init__(self, share: float, start: float) -> None:
        self.share, self.left = share, start

    def allowed(self) -> bool:
        return self.left >= 1 - 1e-9

    def after(self, answer: int) -> None:
        self.left += self.share - (abs(answer) == 2)


class StrongListener:
    """Feels the gap between two tracks with the noise of the Elo model, then answers.

    Habits: "threshold", strong when the gap felt passes the listener's own threshold; "share", strong for the
    largest gaps felt so far, a given share of them; "always", strong whenever allowed; "never".
    Moods: "noisy" feels a pair anew each time, "steady" always the same way, "perfect" feels the hidden gap.
    """

    def __init__(
        self,
        hidden: list[float],
        rng: random.Random,
        *,
        mood: str = "noisy",
        habit: str = "threshold",
        threshold: float = THRESHOLD,
        share: float = 0.2,
        jitter: float = 0.0,
        draws: float = 0.0,
    ) -> None:
        self.hidden, self.rng, self.mood, self.habit = hidden, rng, mood, habit
        self.threshold, self.share, self.jitter, self.draws = threshold * LOGIT, share, jitter, draws * LOGIT
        self.noises: dict[Pair, float] = {}
        self.felt_so_far: list[float] = []

    def noise(self) -> float:
        u = self.rng.random()
        return math.log((1 - u) / u) if 0 < u < 1 else 0.0

    def felt(self, a: int, b: int) -> float:
        gap = (self.hidden[a] - self.hidden[b]) * LOGIT
        if self.mood == "perfect":
            return gap
        if self.mood == "noisy":
            return gap + self.noise()
        low, high = min(a, b), max(a, b)
        if (low, high) not in self.noises:
            self.noises[low, high] = self.noise()
        return gap + (self.noises[low, high] if a == low else -self.noises[low, high])

    def answer(self, a: int, b: int, strong_allowed: bool) -> int:
        felt = self.felt(a, b)
        if abs(felt) < self.draws:
            return 0
        strong = self.habit != "never" and self.is_large(abs(felt)) and strong_allowed
        return (2 if strong else 1) * (1 if felt > 0 else -1)

    def is_large(self, size: float) -> bool:
        if self.habit == "always":
            return True
        if self.habit == "share":
            past = self.felt_so_far
            bisect.insort(past, size)
            if len(past) > 5:
                return bisect.bisect_right(past, size) > (1 - self.share) * len(past)
        return size > self.threshold * math.exp(self.jitter * self.rng.gauss(0, 1) if self.jitter else 0.0)


# --- Readers: ratings from the answers ---


class Reader:
    """Skills in logits around 0. `threshold` is what the reader takes a strong choice to mean."""

    def __init__(self, size: int, threshold: float = THRESHOLD) -> None:
        self.size, self.threshold = size, threshold * LOGIT
        self.played = [0] * size

    def learn(self, duel: Duel) -> None:
        self.played[duel.first] += 1
        self.played[duel.second] += 1

    def skills(self) -> list[float]:
        raise NotImplementedError

    def skills_now(self) -> list[float]:
        """Skills without a full refit: good enough to choose a duel."""
        return self.skills()

    def ratings(self) -> list[float]:
        return [START_RATING + s / LOGIT for s in self.skills()]

    def variances(self) -> list[float]:
        """How unsure each skill is. By default: a prior, and a fifth of a logit of information per duel."""
        return [1 / (1 / (PRIOR_SD * LOGIT) ** 2 + 0.2 * n) for n in self.played]

    def gap_variance(self, a: int, b: int, variances: list[float]) -> float:
        return variances[a] + variances[b]


class Elo(Reader):
    """The application's Elo. A strong answer moves both ratings `strong` times as much."""

    def __init__(self, size: int, strong: float = 1.0) -> None:
        super().__init__(size)
        self.points = [START_RATING] * size
        self.strong = strong

    def learn(self, duel: Duel) -> None:
        a, b, points = duel.first, duel.second, self.points
        result = "A" if duel.answer > 0 else "B" if duel.answer < 0 else "D"
        update = EloService.update_ratings(EloUpdateInput(points[a], points[b], self.played[a], self.played[b], result))
        scale = self.strong if abs(duel.answer) == 2 else 1.0
        points[a] += scale * (update.rating_a_after - points[a])
        points[b] += scale * (update.rating_b_after - points[b])
        super().learn(duel)

    def skills(self) -> list[float]:
        return [(p - START_RATING) * LOGIT for p in self.points]


class IntervalElo(Elo):
    """The application's K-factors, each answer pushing by the slope of its own probability."""

    def __init__(self, size: int, threshold: float = THRESHOLD) -> None:
        super().__init__(size)
        self.threshold = threshold * LOGIT

    def learn(self, duel: Duel) -> None:
        a, b, points = duel.first, duel.second, self.points
        slope, _ = push((points[a] - points[b]) * LOGIT, *interval(duel.answer, self.threshold, duel.strong_allowed))
        points[a] += (64.0 if self.played[a] < 5 else 32.0) * slope
        points[b] -= (64.0 if self.played[b] < 5 else 32.0) * slope
        Reader.learn(self, duel)


class Glicko(Reader):
    """A skill and its uncertainty per track, updated at each answer: no history needed.

    from_played: the uncertainty is not stored but derived from the number of duels played.
    """

    def __init__(
        self,
        size: int,
        threshold: float = THRESHOLD,
        prior_sd: float = PRIOR_SD,
        from_played: bool = False,
    ) -> None:
        super().__init__(size, threshold)
        self.mean = [0.0] * size
        self.variance = [(prior_sd * LOGIT) ** 2] * size
        self.from_played = from_played

    def learn(self, duel: Duel) -> None:
        a, b = duel.first, duel.second
        variances = self.variances()
        var_a, var_b = variances[a], variances[b]
        var = var_a + var_b
        before = gap = self.mean[a] - self.mean[b]
        low, high = interval(duel.answer, self.threshold, duel.strong_allowed)
        for _ in range(8):  # most likely gap given the belief and the answer
            slope, curvature = push(gap, low, high)
            gap -= ((gap - before) / var - slope) / (1 / var + curvature)
        curvature = push(gap, low, high)[1]
        shrink = curvature / (1 + curvature * var)
        self.mean[a] += var_a * (gap - before) / var
        self.mean[b] -= var_b * (gap - before) / var
        self.variance[a] -= var_a**2 * shrink
        self.variance[b] -= var_b**2 * shrink
        super().learn(duel)

    def skills(self) -> list[float]:
        return self.mean

    def variances(self) -> list[float]:
        return super().variances() if self.from_played else self.variance


def threshold_slope(gap: float, threshold: float, answer: int) -> float:
    """Slope of the log-probability of an answer given while strong choices were allowed, along the threshold."""
    near = sigmoid(abs(answer) / answer * gap - threshold)  # probability of a strong answer on the answer's side
    if abs(answer) == 2:
        return -(1 - near)
    middle = sigmoid(abs(answer) / answer * gap)
    return near * (1 - near) / max(middle - near, 1e-12)


class Fitted(Reader):
    """Most likely skills given every answer at once: Bradley-Terry with a normal prior, read through intervals.

    strong_weight: instead of intervals, plain Bradley-Terry where a strong answer counts as that many duels.
    fit_threshold: the meaning of a strong choice is fitted too, around the default.
    """

    def __init__(
        self,
        size: int,
        threshold: float = THRESHOLD,
        prior_sd: float = PRIOR_SD,
        strong_weight: float | None = None,
        fit_threshold: bool = False,
        threshold_doubt: float = 2.0,
    ) -> None:
        super().__init__(size, threshold)
        self.threshold_doubt = threshold_doubt  # standard deviation of the log of the threshold, before any answer
        self.prior = 1 / (prior_sd * LOGIT) ** 2
        self.center = [0.0] * size
        self.skill = [0.0] * size
        self.variance = [1 / self.prior] * size
        self.strong_weight, self.fit_threshold = strong_weight, fit_threshold
        self.default = self.threshold
        self.duels: list[Duel] = []
        self.met: list[list[tuple[int, float, Duel]]] = [[] for _ in range(size)]

    def learn(self, duel: Duel) -> None:
        self.duels.append(duel)
        self.met[duel.first].append((duel.second, 1.0, duel))
        self.met[duel.second].append((duel.first, -1.0, duel))
        super().learn(duel)
        self.update(sweeps=3)

    def bounds(self, duel: Duel) -> tuple[float, float, float]:
        if self.strong_weight is None:
            return *interval(duel.answer, self.threshold, duel.strong_allowed), 1.0
        sign = (duel.answer > 0) - (duel.answer < 0)
        return *interval(sign, INF, False), self.strong_weight if abs(duel.answer) == 2 else 1.0

    def held(self, track: int) -> float:
        """How strongly the prior holds this track near its centre."""
        return self.prior

    def step(self, i: int) -> None:
        """One Newton step on the skill of a track, the others staying where they are."""
        skill, hold = self.skill, self.held(i)
        gradient, curvature = hold * (self.center[i] - skill[i]), hold
        for other, side, duel in self.met[i]:
            low, high, weight = self.bounds(duel)
            slope, bend = push(side * (skill[i] - skill[other]), low, high)
            gradient += weight * side * slope
            curvature += weight * bend
        skill[i] += max(-1.0, min(1.0, gradient / curvature))
        self.variance[i] = 1 / curvature

    def update(self, sweeps: int = 30) -> None:
        for _ in range(sweeps):
            for i in range(self.size):
                self.step(i)
            if self.fit_threshold:
                self.update_threshold()

    def update_threshold(self) -> None:
        """One damped step towards the most likely threshold, held near the default while answers are few."""
        log_gap = math.log(self.threshold / self.default)
        score, weight = -log_gap / self.threshold_doubt**2, 1 / self.threshold_doubt**2
        for duel in self.duels:
            if duel.strong_allowed and duel.answer:
                slope = threshold_slope(self.skill[duel.first] - self.skill[duel.second], self.threshold, duel.answer)
                score += slope * self.threshold
                weight += (slope * self.threshold) ** 2
        self.threshold *= math.exp(max(-0.3, min(0.3, score / weight)))

    def skills(self) -> list[float]:
        self.update()
        return self.skill

    def skills_now(self) -> list[float]:
        return self.skill

    def variances(self) -> list[float]:
        return self.variance


class Forgetful(Fitted):
    """Was not told whether a strong choice was available: takes every plain answer as given with one in hand."""

    def learn(self, duel: Duel) -> None:
        super().learn(Duel(duel.first, duel.second, duel.answer, True))


class ShownOnly(Fitted):
    """The ranking shown is fitted; the application's Elo, blind to strong choices, keeps choosing the duels."""

    def __init__(self, size: int) -> None:
        super().__init__(size, fit_threshold=True)
        self.elo = Elo(size)

    def learn(self, duel: Duel) -> None:
        self.elo.learn(duel)
        super().learn(duel)

    def skills_now(self) -> list[float]:
        return self.elo.skills()


class Bayesian(Reader):
    """A joint normal belief on every skill: each answer updates all the means and the whole covariance."""

    def __init__(self, size: int, threshold: float = THRESHOLD, prior_sd: float = PRIOR_SD) -> None:
        super().__init__(size, threshold)
        self.mean = [0.0] * size
        self.cov = [[(prior_sd * LOGIT) ** 2 if i == j else 0.0 for j in range(size)] for i in range(size)]

    def learn(self, duel: Duel) -> None:
        cov = self.cov
        link = [w - x for w, x in zip(cov[duel.first], cov[duel.second], strict=True)]
        var = link[duel.first] - link[duel.second]
        before = gap = self.mean[duel.first] - self.mean[duel.second]
        low, high = interval(duel.answer, self.threshold, duel.strong_allowed)
        for _ in range(8):
            slope, curvature = push(gap, low, high)
            gap -= ((gap - before) / var - slope) / (1 / var + curvature)
        curvature = push(gap, low, high)[1]
        shrink = curvature / (1 + curvature * var)
        for i, c in enumerate(link):
            self.mean[i] += c * (gap - before) / var
            row, factor = cov[i], shrink * c
            for j, d in enumerate(link):
                row[j] -= factor * d
        super().learn(duel)

    def skills(self) -> list[float]:
        return self.mean

    def variances(self) -> list[float]:
        return [self.cov[i][i] for i in range(self.size)]

    def gap_variance(self, a: int, b: int, variances: list[float]) -> float:
        return self.cov[a][a] + self.cov[b][b] - 2 * self.cov[a][b]


# --- Choosers: the next duel ---


class Algorithm:
    def __init__(self, reader: Reader, chooser: Callable[[Algorithm, random.Random], Pair]) -> None:
        self.reader, self.chooser = reader, chooser
        self.pair_counts: Counter[Pair] = Counter()
        self.recent: deque[Pair] = deque(maxlen=RECENT_WINDOW)
        self.strong_allowed = False

    def choose(self, rng: random.Random, strong_allowed: bool) -> Pair:
        self.strong_allowed = strong_allowed
        return self.chooser(self, rng)

    def learn(self, duel: Duel) -> None:
        key = (min(duel.first, duel.second), max(duel.first, duel.second))
        self.pair_counts[key] += 1
        self.recent.append(key)
        self.reader.learn(duel)

    def session(self) -> Session:
        """What the choosers of the binary study expect."""
        ratings = [START_RATING + s / LOGIT for s in self.reader.skills_now()]
        return Session(ratings, self.reader.played, recent=self.recent, pair_counts=self.pair_counts)

    def met(self, a: int, b: int) -> int:
        return self.pair_counts[min(a, b), max(a, b)]


def app(algorithm: Algorithm, rng: random.Random) -> Pair:
    """The application's matchmaking."""
    return current(algorithm.session(), rng)


def balanced(algorithm: Algorithm, rng: random.Random) -> Pair:
    """The track with the fewest duels meets the closest rating; each past meeting counts as 100 points of gap."""
    return balanced_close(algorithm.session(), rng)


def random_pairs(algorithm: Algorithm, rng: random.Random) -> Pair:
    a, b = rng.sample(range(algorithm.reader.size), 2)
    return a, b


def expected_information(algorithm: Algorithm, a: int, b: int, skills: list[float], variances: list[float]) -> float:
    """Variance of the gap times the information expected from the answer: what the duel should teach."""
    reader = algorithm.reader
    gap, var = skills[a] - skills[b], reader.gap_variance(a, b, variances)
    step = math.sqrt(3 * var)
    allowed = algorithm.strong_allowed
    expected = (
        4 * information(gap, reader.threshold, allowed)
        + information(gap + step, reader.threshold, allowed)
        + information(gap - step, reader.threshold, allowed)
    ) / 6
    return var * expected / (1 + algorithm.met(a, b))


def informative(algorithm: Algorithm, rng: random.Random) -> Pair:
    """The track with the fewest duels meets the opponent that should teach the most, given the strong choices left."""
    reader = algorithm.reader
    skills, variances = reader.skills_now(), reader.variances()
    seed = max(range(reader.size), key=lambda i: (-reader.played[i], variances[i], rng.random()))
    others = (i for i in range(reader.size) if i != seed)
    return seed, max(others, key=lambda o: (expected_information(algorithm, seed, o, skills, variances), rng.random()))


def connecting(algorithm: Algorithm, rng: random.Random) -> Pair:
    """The track with the fewest duels meets the opponent whose answer should shrink the doubt on all gaps the most.

    A duel between a and b with information w turns the covariance C into C - w l l' / (1 + w s), where l is the
    column of a minus the column of b and s the variance of their gap. The sum of the variances of every gap between
    two tracks, size * trace(C) - sum(C), then drops by w / (1 + w s) * (size * |l|² - sum(l)²).
    """
    reader: Bayesian = algorithm.reader  # type: ignore[assignment]
    size, cov, skills = reader.size, reader.cov, reader.mean
    seed = min(range(size), key=lambda i: (reader.played[i], rng.random()))

    def worth(other: int) -> tuple[float, float]:
        link = [x - y for x, y in zip(cov[seed], cov[other], strict=True)]
        var = link[seed] - link[other]
        w = expected_information(algorithm, seed, other, skills, []) * (1 + algorithm.met(seed, other)) / var
        drop = w / (1 + w * var) * (size * sum(x * x for x in link) - sum(link) ** 2)
        return drop, rng.random()

    return seed, max((i for i in range(size) if i != seed), key=worth)


class TiersFirst(Algorithm):
    """One tap per track first (love it, like it, meh), then duels. The tier is only a starting belief."""

    def __init__(self, reader: Fitted, chooser: Callable[[Algorithm, random.Random], Pair]) -> None:
        super().__init__(reader, chooser)
        self.taps = 0

    def tap(self, tier: int) -> None:
        reader: Fitted = self.reader  # type: ignore[assignment]
        reader.center[self.taps] = reader.skill[self.taps] = tier * 200.0 * LOGIT
        self.taps += 1


ALGORITHMS: dict[str, Callable[[int], Algorithm]] = {
    # The application, and the smallest changes to it
    "app": lambda n: Algorithm(Elo(n), app),
    "app, strong x2": lambda n: Algorithm(Elo(n, strong=2.0), app),
    "app, interval elo": lambda n: Algorithm(IntervalElo(n), app),
    "app, ranking fitted": lambda n: Algorithm(ShownOnly(n), app),
    # Readers compared under the same balanced matchmaking
    "elo + balanced": lambda n: Algorithm(Elo(n), balanced),
    "interval elo + balanced": lambda n: Algorithm(IntervalElo(n), balanced),
    "glicko + balanced": lambda n: Algorithm(Glicko(n), balanced),
    "glicko from played + balanced": lambda n: Algorithm(Glicko(n, from_played=True), balanced),
    "fitted, strong ignored + balanced": lambda n: Algorithm(Fitted(n, strong_weight=1.0), balanced),
    "fitted, strong x2 + balanced": lambda n: Algorithm(Fitted(n, strong_weight=2.0), balanced),
    "fitted + balanced": lambda n: Algorithm(Fitted(n), balanced),
    "fitted, fitted threshold + balanced": lambda n: Algorithm(Fitted(n, fit_threshold=True), balanced),
    "fitted, availability unknown + balanced": lambda n: Algorithm(Forgetful(n, fit_threshold=True), balanced),
    # Choosers compared under the same reader
    "fitted, fitted threshold + app": lambda n: Algorithm(Fitted(n, fit_threshold=True), app),
    "fitted, fitted threshold + random": lambda n: Algorithm(Fitted(n, fit_threshold=True), random_pairs),
    "fitted, fitted threshold + informative": lambda n: Algorithm(Fitted(n, fit_threshold=True), informative),
    # References: the full Bayesian belief, and a first sort into three tiers
    "bayesian + connecting": lambda n: Algorithm(Bayesian(n), connecting),
    "tiers, then fitted + balanced": lambda n: TiersFirst(Fitted(n, prior_sd=200.0, fit_threshold=True), balanced),
}


# --- Runs and report ---


def follow(
    name: str,
    seed: int,
    size: int = 50,
    generations: int = 10,
    spread: str = "narrow",
    share: float = 1.0,
    start: float = 1.0,
    **listener: float | str,
) -> dict[str, list[float]]:
    """One playlist: after each generation (size / 2 answers), accuracy, top 10 found, share of strong answers."""
    hidden = hidden_tastes(size, spread, random.Random(f"hidden-{seed}"))
    judge = StrongListener(hidden, random.Random(f"listener-{seed}"), share=share, **listener)  # type: ignore[arg-type]
    rng = random.Random(f"matchmaking-{seed}")
    algorithm = ALGORITHMS[name](size)
    quota = Quota(share, start)
    taps = (
        tiers(hidden, spread, judge.mood, random.Random(f"tiers-{seed}")) if isinstance(algorithm, TiersFirst) else []
    )
    run: dict[str, list[float]] = {"accuracy": [], "top": [], "strong": []}
    answers = 0
    for step in range(1, generations + 1):
        strong = 0
        while answers < step * size // 2:
            answers += 1
            if answers <= len(taps):
                algorithm.tap(taps[answers - 1])  # type: ignore[attr-defined]
                continue
            allowed = quota.allowed()
            a, b = algorithm.choose(rng, allowed)
            answer = judge.answer(a, b, allowed)
            quota.after(answer)
            strong += abs(answer) == 2
            algorithm.learn(Duel(a, b, answer, allowed))
        found = algorithm.reader.ratings()
        run["accuracy"].append(order_accuracy(found, hidden))
        run["top"].append(top_overlap(found, hidden, top=max(3, size // 5)))
        run["strong"].append(strong / (size // 2))
    return run


def answers_to_reach(curve: list[float], goal: float, size: int) -> int | None:
    """Answers needed for the mean curve to reach the goal, by linear interpolation between generations."""
    points = [0.5, *curve]
    for i in range(1, len(points)):
        if points[i] >= goal:
            return round((i - 1 + (goal - points[i - 1]) / (points[i] - points[i - 1])) * size / 2)
    return None


def measure(name: str, seeds: range, pool: ProcessPoolExecutor, **setting: float | str) -> dict[str, list[float]]:
    """Mean curves over the seeds, and the 95% margin on the accuracy."""
    runs = list(pool.map(partial(follow, name, **setting), seeds))  # type: ignore[arg-type]
    mean = {key: [statistics.fmean(step) for step in zip(*(r[key] for r in runs), strict=True)] for key in runs[0]}
    spreads = [statistics.stdev(step) for step in zip(*(r["accuracy"] for r in runs), strict=True)]
    mean["margin"] = [1.96 * s / math.sqrt(len(runs)) for s in spreads]
    return mean


def main() -> None:
    parser = argparse.ArgumentParser(description="Ranking after very few duels, with strong choices")
    parser.add_argument("--sizes", type=int, nargs="+", default=[50])
    parser.add_argument("--spreads", nargs="+", choices=[*SPREADS, "favourites"], default=list(SPREADS))
    parser.add_argument("--moods", nargs="+", choices=["noisy", "steady", "perfect"], default=["noisy"])
    parser.add_argument("--habits", nargs="+", choices=["threshold", "share", "always", "never"], default=["threshold"])
    parser.add_argument("--thresholds", type=float, nargs="+", default=[THRESHOLD], help="of the listener, Elo points")
    parser.add_argument("--shares", type=float, nargs="+", default=[0.0, 1.0], help="quota: strong choices per duel")
    parser.add_argument("--start", type=float, default=1.0, help="strong choices available at first")
    parser.add_argument("--jitter", type=float, default=0.0, help="how much the listener's threshold wanders")
    parser.add_argument("--draws", type=float, default=0.0, help="gap felt under which the listener calls a draw")
    parser.add_argument("--algorithms", nargs="+", choices=ALGORITHMS, default=list(ALGORITHMS))
    parser.add_argument("--runs", type=int, default=200)
    parser.add_argument("--first-seed", type=int, default=0, help="1000 and above: seeds kept for tuning")
    parser.add_argument("--generations", type=int, default=6)
    parser.add_argument("--json", help="also write the curves to this file")
    args = parser.parse_args()
    seeds = range(args.first_seed, args.first_seed + args.runs)
    shown = [g for g in (1, 2, 3, 4, 5, 6, 8, 10) if g <= args.generations]
    out = []
    with ProcessPoolExecutor() as pool:
        for size in args.sizes:
            for spread in args.spreads:
                for mood in args.moods:
                    for habit in args.habits:
                        for threshold in args.thresholds:
                            for share in args.shares:
                                setting = {
                                    "size": size,
                                    "spread": spread,
                                    "mood": mood,
                                    "habit": habit,
                                    "threshold": threshold,
                                    "share": share,
                                    "start": args.start if share else 0.0,
                                    "jitter": args.jitter,
                                    "draws": args.draws,
                                    "generations": args.generations,
                                }
                                title = f"{size} tracks, {spread} spread, {mood} listener, "
                                title += f"{habit} {threshold:.0f}, quota {share:.0%}" if share else "no strong choices"
                                print(f"\n## {title}\n")
                                head = [f"gen {g}" for g in shown] + [
                                    "±",
                                    "70%",
                                    "75%",
                                    "80%",
                                    "top",
                                    "strong",
                                    "gen 1",
                                ]
                                print("| algorithm | " + " | ".join(head) + " |")
                                print("|" + "---|" * (len(head) + 1))
                                for name in args.algorithms:
                                    mean = measure(name, seeds, pool, **setting)
                                    goals = [answers_to_reach(mean["accuracy"], g, size) for g in (0.70, 0.75, 0.80)]
                                    cells = [f"{mean['accuracy'][g - 1]:.1%}" for g in shown]
                                    cells += [f"{max(mean['margin']):.1%}", *(str(g or "-") for g in goals)]
                                    cells += [f"{mean['top'][min(2, len(mean['top']) - 1)]:.0%}"]
                                    cells += [f"{statistics.fmean(mean['strong']):.0%}", f"{mean['strong'][0]:.0%}"]
                                    print(f"| {name} | " + " | ".join(cells) + " |", flush=True)
                                    out.append({**setting, "algorithm": name, **mean})
    if args.json:
        with open(args.json, "w") as file:
            json.dump(out, file)


if __name__ == "__main__":
    main()
