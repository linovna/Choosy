"""Which algorithm gives a decent ranking with very few duels?

An algorithm is a way to choose the duels and a way to read them. Both matter at the start: the Elo rating of the
application forgets part of what the first duels say.

    DATABASE_URL=sqlite:// python -m simulations.early --help
"""

from __future__ import annotations

import argparse
import json
import math
import random
import statistics
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from simulations.convergence import (
    LOGIT,
    SPREADS,
    START_RATING,
    BinaryInsertion,
    BradleyTerry,
    Listener,
    Pair,
    Session,
    balanced_close,
    current,
    hidden_ratings,
    order_accuracy,
    random_pair,
)

PRIOR_SD = 300.0


class Algorithm:
    """The application: its matchmaking, its Elo ratings."""

    def __init__(self, size: int) -> None:
        self.session = Session.new(size)

    def choose(self, rng: random.Random) -> Pair:
        return current(self.session, rng)

    def learn(self, winner: int, loser: int) -> None:
        self.session.record(winner, loser)

    def ratings(self) -> list[float]:
        return list(self.session.ratings)


class RandomElo(Algorithm):
    def choose(self, rng: random.Random) -> Pair:
        return random_pair(self.session, rng)


class BalancedElo(Algorithm):
    """The track with the fewest duels meets the closest rating."""

    def choose(self, rng: random.Random) -> Pair:
        return balanced_close(self.session, rng)


class FittedReading(Algorithm):
    """The application's matchmaking, every duel read at once by Bradley-Terry."""

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.fit = BradleyTerry(size, PRIOR_SD)

    def ratings(self) -> list[float]:
        self.fit.update(self.session.history)
        return self.fit.ratings()


class BalancedFitted(FittedReading):
    """The track with the fewest duels meets the closest Bradley-Terry rating."""

    def choose(self, rng: random.Random) -> Pair:
        self.fit.update(self.session.history, sweeps=3)
        return balanced_close(
            Session(self.fit.ratings(), self.session.played, pair_counts=self.session.pair_counts), rng
        )


class Insertion(Algorithm):
    """Binary insertion alone. Stops learning once every track is placed."""

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.sorter = BinaryInsertion()

    def choose(self, rng: random.Random) -> Pair:
        return self.sorter(self.session, rng)

    def ratings(self) -> list[float]:
        """Positions turned into ratings: the quantiles of a normal law, so that they can be drawn beside the others."""
        if self.sorter.waiting is None:
            return super().ratings()
        normal = statistics.NormalDist(START_RATING, 200)
        order = self.sorter.order()
        count = max(len(self.sorter.ranked), 1)
        waiting = set(self.sorter.waiting)
        return [START_RATING if t in waiting else normal.inv_cdf((o + 0.5) / count) for t, o in enumerate(order)]


class Hybrid(BalancedFitted):
    """Binary insertion first, then balanced duels. Bradley-Terry reads all of them, so late duels fix early errors."""

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.sorter = BinaryInsertion()

    def choose(self, rng: random.Random) -> Pair:
        if self.sorter.waiting != []:
            pair = self.sorter(self.session, rng)
            if self.sorter.waiting:
                return pair
        return super().choose(rng)


class CoarseHybrid(BalancedFitted):
    """Sort 7 tracks, place each other one among them in 3 duels, then balanced duels."""

    ANCHORS = 7

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.sorter = BinaryInsertion()
        self.order: list[int] = []

    def choose(self, rng: random.Random) -> Pair:
        sorter = self.sorter
        if not self.order:
            self.order = rng.sample(range(len(self.session.ratings)), len(self.session.ratings))
            sorter.waiting = self.order[1 : self.ANCHORS]
            sorter.ranked = [self.order[0]]
            sorter.low, sorter.high = 0, 1
            self.next = self.ANCHORS
        if sorter.waiting:
            pair = sorter(self.session, rng)
            if sorter.waiting:
                return pair
            self.low, self.high = 0, len(sorter.ranked)
        elif self.next < len(self.order):
            middle = (self.low + self.high) // 2
            if self.session.history[-1][0] == self.order[self.next]:
                self.low = middle + 1
            else:
                self.high = middle
            if self.low >= self.high:
                self.next += 1
                self.low, self.high = 0, len(sorter.ranked)
        if self.next < len(self.order):
            return self.order[self.next], sorter.ranked[(self.low + self.high) // 2]
        return super().choose(rng)


class TiersFirst(BalancedFitted):
    """One tap per track first (love it, like it, meh), then balanced duels. The tier is only a starting belief."""

    TIER_GAP = 200.0
    TIER_SD = 200.0  # surer than without a tap: a first duel should not throw a track out of its tier

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.fit = BradleyTerry(size, self.TIER_SD)
        self.tiers: list[int] = []

    def tap(self, tier: int) -> None:
        """Tier of the next track: -1, 0 or 1."""
        track = len(self.tiers)
        self.tiers.append(tier)
        self.fit.center[track] = self.fit.skill[track] = tier * self.TIER_GAP * LOGIT


class Bayesian(Algorithm):
    """A joint normal belief on every rating, and the duel expected to teach the most.

    Each answer updates the mean and the covariance of all the tracks. The next duel maximises p(1 - p) x variance of
    the gap: the greedy choice of a D-optimal design. On a fresh track this is a binary search, but a soft one.
    """

    def __init__(self, size: int) -> None:
        super().__init__(size)
        self.mean = [0.0] * size
        self.cov = [[(PRIOR_SD * LOGIT) ** 2 if i == j else 0.0 for j in range(size)] for i in range(size)]

    def choose(self, rng: random.Random) -> Pair:
        mean, cov, met = self.mean, self.cov, self.session.pair_counts
        best, pairs = -1.0, []
        for a in range(len(mean)):
            row, var_a, mean_a = cov[a], cov[a][a], mean[a]
            for b in range(a + 1, len(mean)):
                var = var_a + cov[b][b] - 2 * row[b]
                p = 1 / (1 + math.exp((mean[b] - mean_a) / math.sqrt(1 + math.pi * var / 8)))
                score = p * (1 - p) * var
                if (a, b) in met:
                    score /= 1 + met[a, b]
                if score > best + 1e-9:
                    best, pairs = score, [(a, b)]
                elif score > best - 1e-9:
                    pairs.append((a, b))
        return rng.choice(pairs)

    def learn(self, winner: int, loser: int) -> None:
        super().learn(winner, loser)
        cov = self.cov
        link = [w - x for w, x in zip(cov[winner], cov[loser], strict=True)]
        var = link[winner] - link[loser]
        before = gap = self.mean[winner] - self.mean[loser]
        for _ in range(8):  # most likely gap given the belief and the answer
            p = 1 / (1 + math.exp(-gap))
            gap -= ((gap - before) / var - (1 - p)) / (1 / var + p * (1 - p))
        p = 1 / (1 + math.exp(-gap))
        shrink = p * (1 - p) / (1 + p * (1 - p) * var)
        for i, c in enumerate(link):
            self.mean[i] += c * (gap - before) / var
            row, factor = cov[i], shrink * c
            for j, d in enumerate(link):
                row[j] -= factor * d

    def ratings(self) -> list[float]:
        return [START_RATING + m / LOGIT for m in self.mean]


ALGORITHMS: dict[str, Callable[[int], Algorithm]] = {
    "current": Algorithm,
    "current, fitted": FittedReading,
    "random": RandomElo,
    "balanced": BalancedElo,
    "balanced, fitted": BalancedFitted,
    "insertion": Insertion,
    "hybrid": Hybrid,
    "coarse hybrid": CoarseHybrid,
    "bayesian": Bayesian,
    "tiers first": TiersFirst,
}


def ceiling(duels_per_track: float, size: int, sd: float) -> float:
    """Best accuracy that duels answered with the Elo probability can give, whatever the algorithm.

    A duel carries at most LOGIT² / 4 of Fisher information on the gap. The van Trees inequality then bounds the mean
    squared error of any estimator, hence its correlation with the hidden gap, and Kendall's formula for a normal law
    turns a correlation into a share of well-ordered pairs (normal approximation).
    """
    gain = duels_per_track * size / (size - 1) * (LOGIT * sd) ** 2 / 4
    return 0.5 + math.asin(math.sqrt(gain / (1 + gain))) / math.pi


def tiers(hidden: list[float], spread: str, mood: str, rng: random.Random) -> list[int]:
    """A track judged alone, as noisily as in a duel: the noise of a duel is the difference of two such noises."""
    mean, sd, *_ = SPREADS[spread]
    noise = 0.0 if mood == "perfect" else math.pi / math.sqrt(3) / LOGIT / math.sqrt(2)
    third = statistics.NormalDist(0, math.hypot(sd, noise)).inv_cdf(2 / 3)
    felt = [h - mean + rng.gauss(0, noise) for h in hidden]
    return [(f > third) - (f < -third) for f in felt]


def follow(name: str, size: int, duels_per_track: int, spread: str, mood: str, seed: int) -> list[list[float]]:
    """Hidden ratings, then the ratings found after 0, 1, 2... duels per track. A tap costs as much as a duel."""
    hidden = hidden_ratings(size, spread, random.Random(f"hidden-{seed}"))
    listener = Listener(hidden, mood, random.Random(f"listener-{seed}"))
    rng = random.Random(f"matchmaking-{seed}")
    algorithm = ALGORITHMS[name](size)
    steps = [hidden, algorithm.ratings()]
    taps = tiers(hidden, spread, mood, random.Random(f"tiers-{seed}")) if isinstance(algorithm, TiersFirst) else []
    answers = 0
    for step in range(1, duels_per_track + 1):
        while answers < step * size // 2:
            answers += 1
            if answers <= len(taps):
                algorithm.tap(taps[answers - 1])
                continue
            a, b = algorithm.choose(rng)
            algorithm.learn(*((a, b) if listener.first_wins(a, b) else (b, a)))
        steps.append(algorithm.ratings())
    return steps


def accuracies(seed: int, **options) -> list[float]:
    hidden, *steps = follow(seed=seed, **options)
    return [order_accuracy(found, hidden) for found in steps]


def main() -> None:
    parser = argparse.ArgumentParser(description="Share of the pairs in the right order after very few duels")
    parser.add_argument("--sizes", type=int, nargs="+", default=[20, 50, 100])
    parser.add_argument("--spreads", nargs="+", choices=SPREADS, default=list(SPREADS))
    parser.add_argument("--moods", nargs="+", choices=["noisy", "steady", "perfect"], default=["noisy", "perfect"])
    parser.add_argument("--algorithms", nargs="+", choices=ALGORITHMS, default=list(ALGORITHMS))
    parser.add_argument("--runs", type=int, default=100)
    parser.add_argument("--duels", type=int, default=10, help="duels per track")
    parser.add_argument("--json", help="also write the curves to this file")
    args = parser.parse_args()
    out = []
    with ProcessPoolExecutor() as pool:
        for size in args.sizes:
            for spread in args.spreads:
                for mood in args.moods:
                    print(f"\n## {size} tracks, {spread} spread, {mood} listener\n")
                    steps = range(1, args.duels + 1)
                    print("| duels per track | " + " | ".join(map(str, steps)) + " | ± |")
                    print("|" + "---|" * (args.duels + 2))
                    curves = {}
                    for name in args.algorithms:
                        job = partial(
                            accuracies, name=name, size=size, duels_per_track=args.duels, spread=spread, mood=mood
                        )
                        runs = list(pool.map(job, range(args.runs)))
                        curves[name] = [statistics.fmean(step) for step in zip(*runs, strict=True)]
                        margin = max(1.96 * statistics.stdev(s) / math.sqrt(len(s)) for s in zip(*runs, strict=True))
                        cells = [f"{v:.1%}" for v in curves[name][1:]] + [f"{margin:.1%}"]
                        print(f"| {name} | " + " | ".join(cells) + " |", flush=True)
                    if mood != "perfect":
                        curves["ceiling"] = [ceiling(n, size, SPREADS[spread][1]) for n in range(args.duels + 1)]
                        print("| ceiling | " + " | ".join(f"{v:.1%}" for v in curves["ceiling"][1:]) + " | |")
                    out.append({"size": size, "spread": spread, "mood": mood, "curves": curves})
    if args.json:
        with open(args.json, "w") as file:
            json.dump(out, file)


if __name__ == "__main__":
    main()
