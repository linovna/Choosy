"""Two people who rank the same music: are their compatibility and the songs that divide them found?

DATABASE_URL=sqlite:// python -m simulations.compatibility
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
from collections.abc import Sequence
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from app.services import compatibility_service as service
from app.services.compatibility_service import compare, same_order
from app.services.rating_service import TrackRating
from simulations.application import Application
from simulations.regimes import Listener

SPREAD = 300
PRIORS = (0, 3, 6, 10)
# What is in common: sizes of the lists, and duels per track of each person.
SETTINGS = {
    "One album, barely ranked": ([12], 2),
    "One album": ([12], 5),
    "Three albums": ([12] * 3, 5),
    "Ten albums": ([12] * 10, 5),
    "A playlist of 50": ([50], 5),
}


def ranked(tastes: Sequence[float], rounds: int, rng: random.Random) -> dict[int, TrackRating]:
    judge = Listener([1000 + SPREAD * t for t in tastes], rng)
    app = Application(len(tastes), rng)
    for _ in range(rounds * len(tastes) // 2):
        a, b = app.choose()
        app.learn(a, b, judge.answer(a, b, True))
    return dict(sorted(app.ranking.tracks.items(), key=lambda item: -item[1].rating))


def same_pairs(mine: dict[int, TrackRating], theirs: dict[int, TrackRating]) -> tuple[int, int]:
    """The reading before: pairs in the same order, then all of them."""
    tracks = sorted(mine)
    pairs = [(a, b) for i, a in enumerate(tracks) for b in tracks[i + 1 :]]
    same = sum((mine[a].rating > mine[b].rating) == (theirs[a].rating > theirs[b].rating) for a, b in pairs)
    return same, len(pairs)


def meet(seed: int, setting: str) -> tuple[dict[str, float], dict[str, list[float]]]:
    """The error of each reading, in points of percentage, then what is true of the songs each rule shows."""
    sizes, rounds = SETTINGS[setting]
    rng = random.Random(f"{setting}-{seed}")
    link = max(-0.95, min(0.95, rng.gauss(0.3, 0.35)))
    rankings, hidden, same, pairs = [], {}, 0, 0
    old: dict[str, list[tuple[float, int]]] = {"loved": [], "opposed": []}
    for number, size in enumerate(sizes):
        mine = [rng.gauss(0, 1) for _ in range(size)]
        theirs = [link * m + math.sqrt(1 - link**2) * rng.gauss(0, 1) for m in mine]
        name = {t: number * 1000 + t for t in range(size)}
        hidden |= {name[t]: (mine[t], theirs[t]) for t in range(size)}
        found = [{name[t]: r for t, r in ranked(taste, rounds, rng).items()} for taste in (mine, theirs)]
        rankings.append((number, *found))
        s, p = same_pairs(*found)
        same, pairs = same + s, pairs + p
        places = [{t: i / size for i, t in enumerate(side, 1)} for side in found]
        for t in found[0]:
            worst, gap = max(p[t] for p in places), abs(places[0][t] - places[1][t])
            if worst <= 0.25:
                old["loved"].append((worst, t))
            if gap >= 0.5:
                old["opposed"].append((-gap, t))

    truth = same_order(link)
    errors = {"Pairs in the same order (before)": same / pairs - truth}
    for prior in PRIORS:
        service.PRIOR_TRACKS = prior or 1e-9
        errors[f"Opinions, prior of {prior}"] = compare(rankings).score - truth
    service.PRIOR_TRACKS = 3
    result = compare(rankings)
    shown = {
        "Both love, by place": [min(hidden[t]) for _, t in sorted(old["loved"])[:3]],
        "Both love, by opinion": [min(hidden[t.track_id]) for t in result.loved[:3]],
        "Disagree, by place": [abs(hidden[t][0] - hidden[t][1]) for _, t in sorted(old["opposed"])[:3]],
        "Disagree, by opinion": [
            (hidden[t.track_id][0] - hidden[t.track_id][1]) * math.copysign(1, t.gap) for t in result.opposed[:3]
        ],
    }
    return errors, shown


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--pairs", type=int, default=600)
    people = range(parser.parse_args().pairs)
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        runs = {s: list(pool.map(partial(meet, setting=s), people, chunksize=10)) for s in SETTINGS}
    print("| Typical error, points | " + " | ".join(runs) + " |")
    print("| --- |" + " --- |" * len(runs))
    for name in runs["One album"][0][0]:
        errors = [math.sqrt(statistics.fmean(e[name] ** 2 for e, _ in run)) for run in runs.values()]
        print(f"| {name} | " + " | ".join(f"{100 * e:.1f}" for e in errors) + " |")
    print("\n| True opinion of the songs shown: mean, then how many | " + " | ".join(runs) + " |")
    print("| --- |" + " --- |" * len(runs))
    for name in runs["One album"][0][1]:
        cells = []
        for run in runs.values():
            values = [v for _, shown in run for v in shown[name]]
            cells.append(f"{statistics.fmean(values):.2f}, {len(values) / len(run):.1f}" if values else "none")
        print(f"| {name} | " + " | ".join(cells) + " |")


if __name__ == "__main__":
    main()
