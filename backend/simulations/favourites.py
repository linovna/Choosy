"""Would more duels for the first tracks make the top of a ranking more precise, and what would the rest lose?

The code in use, played by simulated listeners, the same ones for each rule: only what differs from today is told, with
its margin (two standard errors).

    DATABASE_URL=sqlite:// python -m simulations.favourites
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from app.core.ranking import FAVOURITE_BOOST, FAVOURITE_SHARE, RECORDS
from app.services import matchmaking_service
from simulations.application import Application
from simulations.regimes import Listener, measures, tastes

TODAY = (FAVOURITE_SHARE, FAVOURITE_BOOST)
# The share of the tracks that play more often, and how much more.
RULES = {"none": (0.2, 1.0), "today": TODAY, "fifth x2": (0.2, 2.0), "fifth x3": (0.2, 3.0), "tenth x3": (0.1, 3.0)}
MOMENTS = (5, 10, 20)

Run = dict[str, float]


def play(seed: int, rule: tuple[float, float], size: int, shape: str) -> Run:
    """After as many duels per track as `MOMENTS`: how right the top is, and the whole. Then what the records cost."""
    matchmaking_service.FAVOURITE_SHARE, matchmaking_service.FAVOURITE_BOOST = rule
    hidden = tastes(size, shape, random.Random(f"hidden-{seed}"))
    judge = Listener(hidden, random.Random(f"listener-{seed}"))
    app = Application(size, random.Random(f"matchmaking-{seed}"))
    best = sorted(range(size), key=lambda t: -hidden[t])
    run: Run = {}
    for answers in range(1, MOMENTS[-1] * size // 2 + 1):
        a, b = app.choose()
        app.learn(a, b, judge.answer(a, b, True))
        least = min(app.played)
        for record, duels in RECORDS.items():
            if least >= duels:
                run.setdefault(f"answers to {record}", answers)
        moment, rest = divmod(2 * answers, size)
        if rest or moment not in MOMENTS:
            continue
        ratings = [track.rating for track in app.ranking.tracks.values()]
        found = sorted(range(size), key=lambda t: -ratings[t])
        run |= {
            f"first found, {moment}": float(found[0] == best[0]),
            f"top 3 found, {moment}": len({*found[:3]} & {*best[:3]}) / 3,
            f"top 5 found, {moment}": len({*found[:5]} & {*best[:5]}) / 5,
            f"pairs of the top 5 in order, {moment}": statistics.fmean(
                ratings[best[i]] > ratings[best[j]] for i in range(5) for j in range(i + 1, 5)
            ),
            f"all pairs in order, {moment}": measures(ratings, hidden)["order"],
            f"duels of the top 5, {moment}": statistics.fmean(app.played[t] for t in best[:5]),
        }
    return run


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--playlists", type=int, default=400)
    parser.add_argument("--sizes", type=int, nargs="+", default=[12, 50])
    parser.add_argument("--shapes", nargs="+", default=["narrow", "wide"])
    parser.add_argument("--workers", type=int, default=os.cpu_count())
    args = parser.parse_args()
    with ProcessPoolExecutor(args.workers) as pool:
        for size in args.sizes:
            for shape in args.shapes:
                runs = {
                    name: list(pool.map(partial(play, rule=rule, size=size, shape=shape), range(args.playlists)))
                    for name, rule in RULES.items()
                }
                others = [name for name in RULES if name != "today"]
                print(f"\n{size} tracks, {shape} tastes, {args.playlists} playlists\n")
                print(f"| | today | {' | '.join(others)} |\n|{' --- |' * (len(others) + 2)}")
                # The last record may come after the last moment.
                for what in [key for key in runs["today"][0] if all(key in r for rs in runs.values() for r in rs)]:
                    by = 1 if "answers" in what or "duels" in what else 100
                    now = [by * run[what] for run in runs["today"]]
                    cells = []
                    for name in others:
                        gaps = [by * run[what] - n for run, n in zip(runs[name], now, strict=True)]
                        margin = 2 * statistics.stdev(gaps) / math.sqrt(len(gaps))
                        cells.append(f"{statistics.fmean(gaps):+.1f} ± {margin:.1f}")
                    print(f"| {what} | {statistics.fmean(now):.1f} | {' | '.join(cells)} |", flush=True)


if __name__ == "__main__":
    main()
