"""The common ranking of an album: how to read many rankings, each made alone, as the taste of everyone.

The people of a simulated album share part of their taste, play very unequal numbers of duels, and some answer with more
certainty than others. The score to find is what the page announces: how often someone taken at random prefers a track
to another one of the album.

    DATABASE_URL=sqlite:// python -m simulations.everyone
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
import time
from collections import Counter
from collections.abc import Callable, Sequence
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import partial
from itertools import product

from app.services.common_ranking import Opinion, common_ranking
from app.services.rating_service import (
    LOGIT,
    Ranking,
    Tally,
    TrackRating,
    are_settled,
    count_favourites,
    refit,
    sigmoid,
)

SIZE = 12
COMMON_SPREAD = 200.0
# Duels per track of each person: most stop early, a few go very far.
ROUNDS = (2, 2, 2, 3, 3, 5, 5, 8, 10, 20)


@dataclass
class Person:
    taste: list[float]
    hesitation: float
    tallies: list[Tally]
    opinions: dict[int, Opinion]


def rank_alone(taste: list[float], hesitation: float, rounds: int, rng: random.Random) -> Person:
    """As in the app: the track that played least meets the closest rating, and everything is refitted each round."""
    ranking = Ranking({i: TrackRating() for i in range(len(taste))})
    played: Counter[int] = Counter()
    met: Counter[frozenset[int]] = Counter()
    tallies: list[Tally] = []
    for _ in range(rounds):
        for _ in range(len(taste) // 2):
            a = min(ranking.tracks, key=lambda i: (played[i], rng.random()))
            b = min(
                (i for i in ranking.tracks if i != a),
                key=lambda i: (
                    played[i] - played[a] > 1,
                    abs(ranking.tracks[i].rating - ranking.tracks[a].rating) + 100 * met[frozenset((a, i))],
                    rng.random(),
                ),
            )
            u = rng.random()
            felt = taste[a] - taste[b] + hesitation * math.log(u / (1 - u)) / LOGIT
            answer = (2 if abs(felt) > 400 else 1) * (1 if felt > 0 else -1)
            tallies.append(Tally(0, a, b, answer))
            played.update((a, b))
            met[frozenset((a, b))] += 1
        refit(ranking, tallies)
    opinions = {i: Opinion(t.rating, t.doubt, ranking.spread) for i, t in ranking.tracks.items()}
    return Person(taste, hesitation, tallies, opinions)


def scores_of(ratings: Sequence[float], flat: float = 1.0) -> list[float]:
    """How often each track is preferred to another one."""
    n = len(ratings)
    return [
        sum(sigmoid((r - o) * LOGIT * flat) for j, o in enumerate(ratings) if j != i) / (n - 1)
        for i, r in enumerate(ratings)
    ]


def mean(rows: list[list[float]]) -> list[float]:
    return [statistics.fmean(column) for column in zip(*rows, strict=True)]


def ratings_of(person: Person) -> list[float]:
    return [o.rating for o in person.opinions.values()]


# --- the candidates ---


def places(people: list[Person]) -> list[float]:
    """The share of the other tracks each one is above, then the mean: what the page showed before."""
    rows = []
    for p in people:
        r = ratings_of(p)
        rows.append(
            [sum((x > y) + (x == y) / 2 for j, y in enumerate(r) if j != i) / (len(r) - 1) for i, x in enumerate(r)]
        )
    return mean(rows)


def mean_ratings(people: list[Person]) -> list[float]:
    return scores_of(mean([ratings_of(p) for p in people]))


def mean_chances(people: list[Person]) -> list[float]:
    """The chances that the ratings of each person give, then the mean."""
    return mean([scores_of(ratings_of(p)) for p in people])


def all_duels(people: list[Person]) -> list[float]:
    """Every duel of everyone read again at once, as in a shared playlist."""
    ranking = Ranking({i: TrackRating() for i in range(SIZE)})
    refit(
        ranking, [Tally(v, t.first, t.second, t.answer, t.count) for v, p in enumerate(people) for t in p.tallies], 20
    )
    return scores_of([t.rating for t in ranking.tracks.values()])


def meta_analysis(people: list[Person]) -> list[float]:
    """The ratings of each person as measures of the common one, each with its doubt: what the page shows."""
    found = common_ranking([p.opinions for p in people], at_least=1)
    return [found[i].score for i in range(SIZE)]


WAYS: dict[str, Callable[[list[Person]], list[float]]] = {
    "Mean place (before)": places,
    "Mean of the ratings": mean_ratings,
    "Mean of the chances": mean_chances,
    "All the duels at once": all_duels,
    "Meta-analysis": meta_analysis,
}


def in_order(found: list[float], truth: list[float]) -> float:
    pairs = [(i, j) for i in range(len(truth)) for j in range(i)]
    return statistics.fmean(
        0.5 if found[i] == found[j] else float((found[i] > found[j]) == (truth[i] > truth[j])) for i, j in pairs
    )


def album(seed: int, *, nb_people: int, personal: float, ahead: float) -> dict[str, dict[str, float]]:
    rng = random.Random(f"everyone-{seed}")
    common = [rng.gauss(0, COMMON_SPREAD) for _ in range(SIZE)]
    if ahead:
        common[0] = max(common[1:]) + ahead
    people = [
        rank_alone([c + rng.gauss(0, personal) for c in common], rng.choice((0.5, 1, 1, 2)), rng.choice(ROUNDS), rng)
        for _ in range(nb_people)
    ]
    # The truth is about everyone, not only about those who came.
    crowd = [([c + rng.gauss(0, personal) for c in common], rng.choice((0.5, 1, 1, 2))) for _ in range(400)]
    truth = mean([scores_of(taste, 1 / h) for taste, h in crowd])
    centre = statistics.fmean(truth)
    result = {}
    for name, way in WAYS.items():
        start = time.perf_counter()
        found = way(people)
        result[name] = {
            "ms": 1000 * (time.perf_counter() - start),
            "order": in_order(found, truth),
            "error": math.sqrt(statistics.fmean((f - t) ** 2 for f, t in zip(found, truth, strict=True))),
            "scale": sum((f - 0.5) * (t - centre) for f, t in zip(found, truth, strict=True))
            / sum((t - centre) ** 2 for t in truth),
            "lead": (found[0] - max(found[1:])) - (truth[0] - max(truth[1:])),
        }
    ranking = common_ranking([p.opinions for p in people], at_least=1)
    pairs = [(i, j) for i in range(SIZE) for j in range(i)]
    settled = [(i, j) for i, j in pairs if are_settled(ranking[i].track, ranking[j].track)]
    result["Meta-analysis"]["settled"] = len(settled) / len(pairs)
    result["Meta-analysis"]["wrong"] = sum(
        (ranking[i].score > ranking[j].score) != (truth[i] > truth[j]) for i, j in settled
    ) / max(1, len(settled))
    return result


def favourites(seed: int, size: int, doubt: float, leaders: int, ahead: float) -> int:
    """How many favourites are found when so many tracks are that far ahead of the others, in points."""
    rng = random.Random(f"favourites-{size}-{doubt}-{leaders}-{ahead}-{seed}")
    others = [rng.gauss(0, COMMON_SPREAD) for _ in range(size - leaders)]
    ratings = [max(others) + ahead + rng.gauss(0, 50) for _ in range(leaders)] + others
    return count_favourites(
        [TrackRating(r, doubt) for r in sorted((r + rng.gauss(0, doubt) for r in ratings), reverse=True)]
    )


def print_favourites(runs: int) -> None:
    for size, doubt in product((8, 11, 14, 18), (30, 60, 110)):
        print(f"\n{size} tracks, doubt {doubt}")
        for leaders, ahead in ((0, 0), (1, 250), (1, 400), (2, 250), (2, 400), (3, 250), (3, 400)):
            found = Counter(favourites(seed, size, doubt, leaders, ahead) for seed in range(runs))
            print(f"  {leaders} ahead by {ahead}: " + ", ".join(f"{n} found {found[n] / runs:.0%}" for n in range(4)))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--runs", type=int, default=100)
    parser.add_argument("--favourites", action="store_true", help="only how well several favourites are found")
    args = parser.parse_args()
    if args.favourites:
        return print_favourites(args.runs)
    with ProcessPoolExecutor() as pool:
        for nb_people in (5, 20, 100):
            for label, personal, ahead in (("agree", 100, 0), ("differ", 250, 0), ("one far ahead", 150, 300)):
                runs = list(
                    pool.map(partial(album, nb_people=nb_people, personal=personal, ahead=ahead), range(args.runs))
                )
                print(f"\n{nb_people} people, {label}")
                for name in WAYS:
                    cells = {k: statistics.fmean(r[name][k] for r in runs) for k in runs[0][name]}
                    print(
                        f"  {name:24} order {cells['order']:.1%}  error {100 * cells['error']:4.1f}"
                        f"  scale {cells['scale']:.2f}"
                        f"  lead {100 * cells['lead']:+5.1f}  {cells['ms']:6.1f} ms"
                        + (
                            f"  settled {cells['settled']:.0%}, wrong {cells['wrong']:.1%}"
                            if "settled" in cells
                            else ""
                        )
                    )


if __name__ == "__main__":
    main()
