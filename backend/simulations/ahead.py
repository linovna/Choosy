"""What the ranking loses when the phone has the next duels before the last answers.

    DATABASE_URL=sqlite:// python -m simulations.ahead

A pair ready ahead is chosen knowing that the pairs before it are played, but not how they were answered.
"""

from __future__ import annotations

import argparse
import os
import random
import statistics
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from simulations.application import Application
from simulations.regimes import Listener, measures, tastes


def follow(seed: int, size: int, shape: str, ahead: int, duels: int = 20) -> dict[str, list[float]]:
    """Every measure, after 1 to ``duels`` duels per track."""
    hidden = tastes(size, shape, random.Random(f"hidden-{seed}"))
    judge = Listener(hidden, random.Random(f"listener-{seed}"))
    app = Application(size, random.Random(f"matchmaking-{seed}"), True)
    run: dict[str, list[float]] = {}
    line: list[tuple[int, int]] = []
    for answers in range(1, duels * size // 2 + 1):
        while len(line) <= ahead:
            line.append(app.choose(line))
        a, b = line.pop(0)
        app.learn(a, b, judge.answer(a, b, True))
        if 2 * answers % size == 0:
            for key, value in measures([t.rating for t in app.ranking.tracks.values()], hidden).items():
                run.setdefault(key, []).append(value)
    return run


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--playlists", type=int, default=100)
    parser.add_argument("--sizes", type=int, nargs="+", default=[8, 12, 50])
    args = parser.parse_args()
    print("| Tracks | Tastes | Ready ahead | Order at 2 / 5 / 10 / 20 duels a track | Distance |")
    print("| --- | --- | --- | --- | --- |")
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        for size in args.sizes:
            for shape in ("narrow", "wide"):
                for ahead in (0, 1, 2, 3):
                    runs = list(pool.map(partial(follow, size=size, shape=shape, ahead=ahead), range(args.playlists)))
                    at = {k: [statistics.fmean(r[k][n - 1] for r in runs) for n in (2, 5, 10, 20)] for k in runs[0]}
                    order = " / ".join(f"{100 * x:.1f}" for x in at["order"])
                    points = " / ".join(f"{x:.0f}" for x in at["points"])
                    print(f"| {size} | {shape} | {ahead} | {order}% | {points} |", flush=True)


if __name__ == "__main__":
    main()
