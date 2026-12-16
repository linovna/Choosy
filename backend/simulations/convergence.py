"""How many duels does a playlist need before its ranking is right?

Every track gets a hidden rating, a simulated listener answers the duels, and the ranking found is compared
with the hidden one. The "current" strategy runs the real matchmaking and Elo services, not a copy.
The other strategies only exist here, as points of comparison.

    DATABASE_URL=sqlite:// python -m simulations.convergence --help

(The database is never used, but importing the services asks for its address.)
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
from collections import Counter, deque
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field, replace
from functools import partial
from itertools import combinations

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD
from app.services.elo_service import EloService, EloUpdateInput
from app.services.matchmaking_service import MatchmakingCandidate, MatchmakingService

START_RATING = 800.0
RECENT_WINDOW = 50  # as in MatchupService.get_next_matchup
# Hidden ratings: normal law (mean, standard deviation), cut at the bounds below, see docs/ranking/method.md.
SPREADS = {"narrow": (1000.0, 200.0, 400.0, 1600.0), "wide": (1600.0, 530.0, 10.0, 3200.0)}
LOGIT = math.log(10) / 400

Pair = tuple[int, int]


def win_probability(rating_a: float, rating_b: float) -> float:
    return 1.0 / (1.0 + 10.0 ** ((rating_b - rating_a) / 400.0))


# --- The state of a playlist being ranked ---


@dataclass
class Session:
    ratings: list[float]
    played: list[int]
    history: list[Pair] = field(default_factory=list)  # (winner, loser)
    recent: deque[Pair] = field(default_factory=lambda: deque(maxlen=RECENT_WINDOW))
    pair_counts: Counter[Pair] = field(default_factory=Counter)

    @classmethod
    def new(cls, size: int) -> Session:
        return cls([START_RATING] * size, [0] * size)

    def record(self, winner: int, loser: int) -> None:
        update = EloService.update_ratings(
            EloUpdateInput(self.ratings[winner], self.ratings[loser], self.played[winner], self.played[loser], "A")
        )
        self.ratings[winner], self.ratings[loser] = update.rating_a_after, update.rating_b_after
        self.played[winner] += 1
        self.played[loser] += 1
        self.history.append((winner, loser))
        key = (min(winner, loser), max(winner, loser))
        self.recent.append(key)
        self.pair_counts[key] += 1


# --- Strategies: which pair comes next ---

Strategy = Callable[[Session, random.Random], Pair]


def current(session: Session, rng: random.Random) -> Pair:
    """The priorities of the application, without its dose nor its surprises."""
    tracks = [
        MatchmakingCandidate(i, r, n) for i, (r, n) in enumerate(zip(session.ratings, session.played, strict=True))
    ]
    pair = MatchmakingService.select_matchup(tracks, recent_pair_counts=Counter(session.recent), rng=rng, surprise=0)
    assert pair is not None
    return pair[0].track_id, pair[1].track_id


def random_pair(session: Session, rng: random.Random) -> Pair:
    a, b = rng.sample(range(len(session.ratings)), 2)
    return a, b


def closest_only(session: Session, rng: random.Random) -> Pair:
    """Rule 1 of the documentation alone: the two closest ratings, no placement."""
    order = list(range(len(session.ratings)))
    rng.shuffle(order)
    order.sort(key=session.ratings.__getitem__)
    return min(zip(order, order[1:], strict=False), key=lambda p: session.ratings[p[1]] - session.ratings[p[0]])


def least_played(session: Session, rng: random.Random) -> int:
    fewest = min(session.played)
    return rng.choice([i for i, n in enumerate(session.played) if n == fewest])


def balanced_random(session: Session, rng: random.Random) -> Pair:
    """The track with the fewest duels meets anyone."""
    seed = least_played(session, rng)
    return seed, rng.choice([i for i in range(len(session.ratings)) if i != seed])


def balanced_close(session: Session, rng: random.Random, repeat_cost: float = 100.0) -> Pair:
    """The track with the fewest duels meets the closest rating; each past meeting counts as 100 points of gap."""
    seed = least_played(session, rng)

    def cost(other: int) -> tuple[float, float]:
        met = session.pair_counts[min(seed, other), max(seed, other)]
        return abs(session.ratings[seed] - session.ratings[other]) + repeat_cost * met, rng.random()

    return seed, min((i for i in range(len(session.ratings)) if i != seed), key=cost)


def without_repeat_rule(session: Session, rng: random.Random) -> Pair:
    """The application without rule 4 (recent pairs)."""
    return current(replace(session, recent=deque()), rng)


def without_anchors(session: Session, rng: random.Random) -> Pair:
    """The application without rule 3: a track in placement meets the closest rating, settled or not."""
    if min(session.played) >= PLACEMENT_MATCH_THRESHOLD:
        return current(session, rng)
    return balanced_close(session, rng, repeat_cost=0.0)


def balanced_after_placement(session: Session, rng: random.Random) -> Pair:
    """The application for the placement, then balanced_close."""
    return (current if min(session.played) < PLACEMENT_MATCH_THRESHOLD else balanced_close)(session, rng)


def balanced_short_memory(session: Session, rng: random.Random) -> Pair:
    """balanced_after_placement that only remembers the recent duels, as the application does today."""
    return balanced_after_placement(replace(session, pair_counts=Counter(session.recent)), rng)


class BayesianInformation:
    """Fit every past duel at once, then ask the question whose answer is the least known.

    Keeps its own ratings (Bradley-Terry model with a normal prior) and their uncertainty, so it needs the whole
    history but no K-factor. A pair already asked is worth less each time.
    """

    def __init__(self) -> None:
        self.fit: BradleyTerry | None = None

    def __call__(self, session: Session, rng: random.Random) -> Pair:
        if self.fit is None:
            self.fit = BradleyTerry(len(session.ratings))
        self.fit.update(session.history, sweeps=3)
        fit = self.fit
        seed = max(range(len(fit.skill)), key=lambda i: (fit.variance[i], rng.random()))

        def information(other: int) -> tuple[float, float]:
            p = 1 / (1 + math.exp(fit.skill[other] - fit.skill[seed]))
            met = session.pair_counts[min(seed, other), max(seed, other)]
            return p * (1 - p) * (fit.variance[seed] + fit.variance[other]) / (1 + met), rng.random()

        return seed, max((i for i in range(len(fit.skill)) if i != seed), key=information)


class BinaryInsertion:
    """No rating: insert each track in a sorted list by dichotomy, then duels between neighbours."""

    def __init__(self) -> None:
        self.ranked: list[int] = []
        self.waiting: list[int] | None = None
        self.low = self.high = 0
        self.seen = 0

    def __call__(self, session: Session, rng: random.Random) -> Pair:
        if self.waiting is None:
            self.waiting = rng.sample(range(len(session.ratings)), len(session.ratings))
            self.ranked = [self.waiting.pop()]
            self.low, self.high = 0, 1
        elif len(session.history) > self.seen and self.waiting:
            middle = (self.low + self.high) // 2
            if session.history[-1][0] == self.waiting[-1]:
                self.low = middle + 1
            else:
                self.high = middle
            if self.low == self.high:
                self.ranked.insert(self.low, self.waiting.pop())
                self.low, self.high = 0, len(self.ranked)
        self.seen = len(session.history)
        if not self.waiting:
            return random_pair(session, rng)
        return self.waiting[-1], self.ranked[(self.low + self.high) // 2]

    def order(self) -> list[int]:
        """Ascending scores: position in the list, the waiting tracks in the middle."""
        scores = {t: float(i) for i, t in enumerate(self.ranked)}
        return [scores.get(t, len(self.ranked) / 2) for t in range(len(self.ranked) + len(self.waiting or []))]


STRATEGIES: dict[str, Callable[[], Strategy]] = {
    "current": lambda: current,
    "without_repeat_rule": lambda: without_repeat_rule,
    "without_anchors": lambda: without_anchors,
    "balanced_after_placement": lambda: balanced_after_placement,
    "balanced_short_memory": lambda: balanced_short_memory,
    "random": lambda: random_pair,
    "closest_only": lambda: closest_only,
    "balanced_random": lambda: balanced_random,
    "balanced_close": lambda: balanced_close,
    "bayesian": BayesianInformation,
}


# --- A second way to read the duels: all of them at once ---


class BradleyTerry:
    """Most likely ratings given every duel, whatever their order. Skills are in natural logits."""

    def __init__(self, size: int, prior_sd: float = 300.0) -> None:
        self.prior = 1 / (prior_sd * LOGIT) ** 2
        self.center = [0.0] * size  # what is believed of each track before any duel
        self.skill = [0.0] * size
        self.variance = [1 / self.prior] * size
        self._met: list[list[tuple[int, int]]] = [[] for _ in range(size)]
        self._read = 0

    def update(self, history: list[Pair], sweeps: int = 30) -> None:
        for winner, loser in history[self._read :]:
            self._met[winner].append((loser, 1))
            self._met[loser].append((winner, 0))
        self._read = len(history)
        for _ in range(sweeps):
            for i, duels in enumerate(self._met):
                gradient, curvature = self.prior * (self.center[i] - self.skill[i]), self.prior
                for other, won in duels:
                    p = 1 / (1 + math.exp(self.skill[other] - self.skill[i]))
                    gradient += won - p
                    curvature += p * (1 - p)
                self.skill[i] += max(-1.0, min(1.0, gradient / curvature))
                self.variance[i] = 1 / curvature

    def ratings(self) -> list[float]:
        return [START_RATING + s / LOGIT for s in self.skill]


# --- The listener ---


def hidden_ratings(size: int, spread: str, rng: random.Random) -> list[float]:
    mean, sd, low, high = SPREADS[spread]
    ratings: list[float] = []
    while len(ratings) < size:
        rating = rng.gauss(mean, sd)
        if low <= rating <= high:
            ratings.append(rating)
    return ratings


class Listener:
    """Prefers the better track with the Elo probability.

    "noisy" draws again each time a pair comes back; "steady" always repeats its first answer, so asking the same
    question twice teaches nothing; "perfect" never makes a mistake.
    """

    def __init__(self, hidden: list[float], mood: str, rng: random.Random) -> None:
        self.hidden, self.mood, self.rng = hidden, mood, rng
        self.answers: dict[Pair, bool] = {}

    def first_wins(self, a: int, b: int) -> bool:
        if self.mood == "perfect":
            return self.hidden[a] > self.hidden[b]
        if self.mood == "noisy":
            return self.rng.random() < win_probability(self.hidden[a], self.hidden[b])
        low, high = min(a, b), max(a, b)
        if (low, high) not in self.answers:
            self.answers[low, high] = self.rng.random() < win_probability(self.hidden[low], self.hidden[high])
        return self.answers[low, high] == (a == low)


# --- Measures ---


def order_accuracy(found: list[float], hidden: list[float]) -> float:
    """Share of the pairs in the right order: 0.5 for a random ranking, 1 for the exact one. A tie counts half."""
    score = 0.0
    for i, j in combinations(range(len(found)), 2):
        gap = (found[i] - found[j]) * (hidden[i] - hidden[j])
        score += 1.0 if gap > 0 else 0.5 if gap == 0 else 0.0
    return score / math.comb(len(found), 2)


def top_overlap(found: list[float], hidden: list[float], top: int = 10) -> float:
    def best(values: list[float]) -> set[int]:
        return set(sorted(range(len(values)), key=values.__getitem__, reverse=True)[:top])

    return len(best(found) & best(hidden)) / top


def rating_error(found: list[float], hidden: list[float]) -> float:
    """Mean error relative to the mean hidden rating. Only gaps mean something in Elo: both sides are centred."""
    shift = statistics.fmean(hidden) - statistics.fmean(found)
    errors = [abs(f + shift - h) for f, h in zip(found, hidden, strict=True)]
    return statistics.fmean(errors) / statistics.fmean(hidden)


@dataclass
class Checkpoint:
    accuracy: float
    refit_accuracy: float  # same duels, read by BradleyTerry instead of Elo
    top10: float
    error: float


@dataclass
class Run:
    checkpoints: list[Checkpoint]
    ranked_at: int | None  # duel after which the interface says "Ranked"
    ranked_accuracy: float | None
    ranked_most_played: int | None
    played: list[int]
    repeated: float  # share of the duels between two tracks that had already met
    lowest_rating: float


def simulate(
    strategy: str,
    size: int,
    duels_per_track: int = 20,
    spread: str = "narrow",
    mood: str = "noisy",
    seed: int = 0,
    refit: bool = False,
) -> Run:
    """One playlist. The hidden ratings depend on the seed only: strategies are compared on the same playlists."""
    hidden = hidden_ratings(size, spread, random.Random(f"hidden-{seed}"))
    listener = Listener(hidden, mood, random.Random(f"listener-{seed}"))
    rng = random.Random(f"matchmaking-{seed}")
    choose = STRATEGIES[strategy]()
    session = Session.new(size)
    fit = BradleyTerry(size)
    run = Run([], None, None, None, session.played, 0.0, START_RATING)

    for duel in range(1, size * duels_per_track // 2 + 1):
        a, b = choose(session, rng)
        session.record(*((a, b) if listener.first_wins(a, b) else (b, a)))
        run.lowest_rating = min(run.lowest_rating, session.ratings[a], session.ratings[b])
        if run.ranked_at is None and min(session.played) >= PLACEMENT_MATCH_THRESHOLD:
            run.ranked_at = duel
            run.ranked_accuracy = order_accuracy(session.ratings, hidden)
            run.ranked_most_played = max(session.played)
        if duel * 2 % size == 0:  # one more duel per track on average
            if refit:
                fit.update(session.history)
            run.checkpoints.append(
                Checkpoint(
                    accuracy=order_accuracy(session.ratings, hidden),
                    refit_accuracy=order_accuracy(fit.ratings(), hidden) if refit else math.nan,
                    top10=top_overlap(session.ratings, hidden),
                    error=rating_error(session.ratings, hidden),
                )
            )
    run.repeated = 1 - len(session.pair_counts) / len(session.history)
    return run


def duels_to_sort(size: int, spread: str, mood: str, seed: int) -> tuple[int, float]:
    """Binary insertion until every track is placed: number of duels, accuracy of the list."""
    hidden = hidden_ratings(size, spread, random.Random(f"hidden-{seed}"))
    listener = Listener(hidden, mood, random.Random(f"listener-{seed}"))
    rng = random.Random(f"matchmaking-{seed}")
    sorter, session = BinaryInsertion(), Session.new(size)
    while True:
        a, b = sorter(session, rng)
        if not sorter.waiting:
            return len(session.history), order_accuracy(sorter.order(), hidden)
        session.record(*((a, b) if listener.first_wins(a, b) else (b, a)))


def reached(curve: list[float], goal: float) -> int | None:
    """First checkpoint from which the curve stays at the goal or above (duels per track)."""
    below = [i for i, value in enumerate(curve) if value < goal]
    first = below[-1] + 1 if below else 0
    return first + 1 if first < len(curve) else None


def _one(seed: int, **options) -> Run:
    return simulate(seed=seed, **options)


def main() -> None:
    parser = argparse.ArgumentParser(description="Convergence of the ranking, by matchmaking strategy")
    parser.add_argument("--sizes", type=int, nargs="+", default=[20, 50, 100])
    parser.add_argument("--spreads", nargs="+", choices=SPREADS, default=list(SPREADS))
    parser.add_argument("--moods", nargs="+", choices=["noisy", "steady", "perfect"], default=["noisy", "steady"])
    parser.add_argument("--strategies", nargs="+", choices=STRATEGIES, default=list(STRATEGIES))
    parser.add_argument("--runs", type=int, default=40, help="playlists simulated per line")
    parser.add_argument("--duels", type=int, default=30, help="duels per track")
    args = parser.parse_args()

    with ProcessPoolExecutor() as pool:
        for size in args.sizes:
            for spread in args.spreads:
                for mood in args.moods:
                    print(f"\n## {size} tracks, {spread} spread, {mood} listener\n")
                    print("Pairs in the right order after n duels per track; n to reach a goal (x size / 2 = duels)\n")
                    print(
                        "| strategy | 5 | 10 | 20 | ± at 20 | 20, refit | top 10 at 20 | error at 20 | 80% | 85% | 90%"
                        " | error<10% | error<5% | repeats | duels min-max | ranked at | accuracy then | max then |"
                    )
                    print("|" + "---|" * 18)
                    for name in args.strategies:
                        job = partial(
                            _one,
                            strategy=name,
                            size=size,
                            duels_per_track=args.duels,
                            spread=spread,
                            mood=mood,
                            refit=True,
                        )
                        print(_row(name, list(pool.map(job, range(args.runs)))), flush=True)
                    sort = partial(_sort_job, size, spread, mood)
                    counts, found = zip(*pool.map(sort, range(args.runs)), strict=True)
                    floor = math.ceil(math.lgamma(size + 1) / math.log(2))
                    print(
                        f"\nBinary insertion: {statistics.fmean(counts):.0f} duels "
                        f"({2 * statistics.fmean(counts) / size:.1f} per track), {statistics.fmean(found):.1%} in order"
                        f". Theoretical minimum for a perfect listener: {floor} duels."
                    )


def _sort_job(size: int, spread: str, mood: str, seed: int) -> tuple[int, float]:
    return duels_to_sort(size, spread, mood, seed)


def mean_curve(runs: list[Run], measure: str) -> list[float]:
    return [
        statistics.fmean(getattr(c, measure) for c in step) for step in zip(*(r.checkpoints for r in runs), strict=True)
    ]


def _row(name: str, runs: list[Run]) -> str:
    accuracy, refit = mean_curve(runs, "accuracy"), mean_curve(runs, "refit_accuracy")
    error = mean_curve(runs, "error")

    def at(curve: list[float], n: int) -> str:
        return f"{curve[n - 1]:.1%}" if n <= len(curve) else "-"

    last = min(20, len(accuracy)) - 1
    margin = 1.96 * statistics.stdev(r.checkpoints[last].accuracy for r in runs) / math.sqrt(len(runs))
    goals = [str(reached(accuracy, g) or "never") for g in (0.80, 0.85, 0.90)]
    goals += [str(reached([-e for e in error], -g) or "never") for g in (0.10, 0.05)]
    ranked = [r for r in runs if r.ranked_at is not None]
    then = ["never"] * 3
    if ranked:
        then = [
            f"{statistics.fmean(r.ranked_at for r in ranked):.0f}" + ("" if len(ranked) == len(runs) else "*"),
            f"{statistics.fmean(r.ranked_accuracy for r in ranked):.1%}",
            f"{statistics.fmean(r.ranked_most_played for r in ranked):.0f}",
        ]
    cells = [
        name,
        at(accuracy, 5),
        at(accuracy, 10),
        at(accuracy, 20),
        f"{margin:.1%}",
        at(refit, 20),
        at(mean_curve(runs, "top10"), 20),
        at(error, 20),
        *goals,
        f"{statistics.fmean(r.repeated for r in runs):.0%}",
        f"{statistics.fmean(min(r.played) for r in runs):.0f}-{statistics.fmean(max(r.played) for r in runs):.0f}",
        *then,
    ]
    return "| " + " | ".join(cells) + " |"


if __name__ == "__main__":
    main()
