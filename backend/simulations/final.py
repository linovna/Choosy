"""The final: which tracks enter it, and how many duels it takes to find the first five.

Someone ranked several lists, some of which they love more than others. The final must find their favourite songs.

    DATABASE_URL=sqlite:// python -m simulations.final
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from app.core.ranking import FAVOURITES, FINALISTS_PER_RANKING
from app.services.matchmaking_service import DuelSession, MatchmakingCandidate, MatchmakingService
from app.services.rating_service import Ranking, Tally, TrackRating, refit
from app.services.standout_service import standout_chance
from simulations.application import Application
from simulations.regimes import Listener

# Albums mostly, and a few long playlists.
SIZES = (10, 11, 12, 12, 13, 14, 16, 18, 50, 100)
ROUNDS = 5
# How far apart the lists are, in points, when their tracks are spread by 300.
BETWEEN_LISTS = 200
SPREAD = 300

Rule = Callable[[int, float, int], float]  # place, chance alone, size


def by_place(place: int, _alone: float, size: int) -> float:
    return place / size


def corrected(power: float) -> Rule:
    return lambda _place, alone, size: 1 - (1 - alone) ** size**power


RULES: dict[str, Rule] = {
    "Place / size (before)": by_place,
    "Chance alone": corrected(0),
    "Chance, square root of the size": corrected(0.5),
    "Chance, whole size": corrected(1),
}

Entry = tuple[int, int, int, float, float]  # list, its size, place, chance alone, hidden rating


def ranked_lists(seed: int, nb_lists: int) -> tuple[list[Entry], list[float]]:
    """The first tracks of each list as the app ranks them, and the hidden ratings of everything."""
    rng = random.Random(f"lists-{seed}")
    entries: list[Entry] = []
    everything: list[float] = []
    for number in range(nb_lists):
        size, centre = rng.choice(SIZES), 1000 + rng.gauss(0, BETWEEN_LISTS)
        hidden = [centre + rng.gauss(0, SPREAD) for _ in range(size)]
        everything += hidden
        judge, app = Listener(hidden, rng), Application(size, rng)
        for _ in range(ROUNDS * size // 2):
            a, b = app.choose()
            app.learn(a, b, judge.answer(a, b, True))
        tracks = app.ranking.tracks
        ratings = [t.rating for t in tracks.values()]
        totals = {
            "size": size,
            "total": sum(ratings),
            "total_squares": sum(r * r for r in ratings),
            "total_doubt2": sum(t.doubt**2 for t in tracks.values()),
        }
        best = sorted(tracks, key=lambda t: -tracks[t].rating)
        for place, track in enumerate(best[:12], 1):
            chance = standout_chance(tracks[track].rating, tracks[track].doubt, **totals)
            alone = 1 - (1 - chance) ** (1 / math.sqrt(size))
            entries.append((number, size, place, alone, hidden[track]))
    return entries, everything


def enter(entries: list[Entry], rule: Rule, finalists: int, per_list: int) -> list[Entry]:
    chosen: list[Entry] = []
    taken: Counter[int] = Counter()
    for entry in sorted(entries, key=lambda e: rule(e[2], e[3], e[1])):
        if len(chosen) < finalists and taken[entry[0]] < per_list:
            taken[entry[0]] += 1
            chosen.append(entry)
    return chosen


def play(hidden: list[float], seed: int, duels: int) -> list[list[int]]:
    """The order of the finalists after 1 to ``duels`` duels each."""
    rng = random.Random(f"final-{seed}")
    judge = Listener(hidden, rng)
    size, orders = len(hidden), []
    played, meetings = [0] * size, Counter[frozenset[int]]()
    tallies: list[Tally] = []
    ranking = Ranking({t: TrackRating() for t in range(size)})
    while len(orders) < duels:
        pair = MatchmakingService.select_matchup(
            [MatchmakingCandidate(t, r.rating, played[t]) for t, r in ranking.tracks.items()],
            lambda t: {o: meetings[frozenset((t, o))] for o in range(size) if o != t},
            rng=rng,
            session=DuelSession([(t.first, t.second) for t in tallies], dict(enumerate(played))),
        )
        a, b = (c.track_id for c in pair or ())
        tallies.append(Tally(0, a, b, judge.answer(a, b, True)))
        meetings[frozenset((a, b))] += 1
        played[a] += 1
        played[b] += 1
        ranking = Ranking({t: TrackRating() for t in range(size)})
        refit(ranking, tallies)
        if min(played) > len(orders):
            orders.append(sorted(range(size), key=lambda t: -ranking.tracks[t].rating))
    return orders


def entrance(seed: int, nb_lists: int, finalists: int, per_list: int) -> dict[str, list[float]]:
    """By rule: share of the five true favourites of all that enter, share of long lists, lists represented."""
    entries, everything = ranked_lists(seed, nb_lists)
    true = set(sorted(everything, reverse=True)[:FAVOURITES])
    found = {}
    for name, rule in RULES.items():
        chosen = enter(entries, rule, finalists, per_list)
        found[name] = [
            sum(e[4] in true for e in chosen) / FAVOURITES,
            sum(e[1] >= 50 for e in chosen) / len(chosen),
            len({e[0] for e in chosen}),
        ]
    return found


def outcome(seed: int, nb_lists: int, finalists: int, duels: int) -> list[list[float]]:
    """After each round: share of the five best finalists found, whether the first one is right, and points lost."""
    entries, _ = ranked_lists(seed, nb_lists)
    hidden = [e[4] for e in enter(entries, corrected(0.5), finalists, FINALISTS_PER_RANKING)]
    best = sorted(range(len(hidden)), key=lambda t: -hidden[t])
    top = set(best[:FAVOURITES])
    return [[len(top & set(o[:FAVOURITES])) / FAVOURITES, float(o[0] == best[0])] for o in play(hidden, seed, duels)]


def average(rows: list[list[float]]) -> list[float]:
    return [statistics.fmean(column) for column in zip(*rows, strict=True)]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--people", type=int, default=200)
    people = range(parser.parse_args().people)
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        print("| Lists | At most per list | Rule | True top 5 that enters | From long lists | Lists represented |")
        print("| --- | --- | --- | --- | --- | --- |")
        for nb_lists, per_list in ((4, 3), (10, 3), (10, 12), (30, 3)):
            runs = list(pool.map(partial(entrance, nb_lists=nb_lists, finalists=12, per_list=per_list), people))
            for name in RULES:
                enters, long, lists = average([r[name] for r in runs])
                print(f"| {nb_lists} | {per_list} | {name} | {enters:.0%} | {long:.0%} | {lists:.1f} |", flush=True)
        print("\n| Finalists | Duels each | Duels | Best five found | First one right |")
        print("| --- | --- | --- | --- | --- |")
        for finalists in (8, 10, 12, 16):
            runs = list(pool.map(partial(outcome, nb_lists=10, finalists=finalists, duels=8), people))
            for duels in (3, 4, 5, 6, 8):
                five, first = average([r[duels - 1] for r in runs])
                print(f"| {finalists} | {duels} | {finalists * duels // 2} | {five:.0%} | {first:.0%} |", flush=True)


if __name__ == "__main__":
    main()
