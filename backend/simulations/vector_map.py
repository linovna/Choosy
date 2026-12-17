"""How true is the map of tastes: are the people next to each dot those with the closest tastes?

DATABASE_URL=sqlite:// python -m simulations.vector_map
"""

from __future__ import annotations

import argparse
import time

import numpy as np

from app.services import taste_map
from app.services.taste_model import Floats, Opinions, learn
from simulations.vectors import TRACKS_PER_ALBUM, World, populate, truth

NEXT_TO = 20


def drawn(world: World, vectors: Floats, *, trust: int) -> Floats:
    """`trust`: in how many shared tracks the vectors are believed. Very many, and they decide alone."""
    usual, taste_map.VECTOR_TRACKS = taste_map.VECTOR_TRACKS, trust
    try:
        return taste_map.draw(
            vectors, taste_map.pulls(vectors, world.opinions, world.opinions.tracks // TRACKS_PER_ALBUM)
        )
    finally:
        taste_map.VECTOR_TRACKS = usual


def sampled(world: World, vectors: Floats, count: int = 1000) -> Floats:
    """A map of some of them, where the others then take place."""
    o = world.opinions
    some = o.people < count
    part = World(**vars(world) | {"opinions": Opinions(*(column[some] for column in vars(o).values()))})
    spots = drawn(part, vectors[:count], trust=10**9)
    return np.concatenate([spots, taste_map.settle(vectors[count:], vectors[:count], spots)])


def judge(world: World, probes: int) -> dict[str, float]:
    vectors = learn(world.opinions, world.nb_people, world.nb_tracks).people
    people = np.random.default_rng(1).choice(world.nb_people, min(probes, world.nb_people), replace=False)
    true = {person: truth(world, person) for person in people}

    def link(far_from) -> float:
        links = []
        for person in people:
            far = far_from(person)
            far[person] = np.inf
            links.append(np.nanmean(true[person][np.argpartition(far, NEXT_TO)[:NEXT_TO]]))
        return 100 * float(np.mean(links))

    def on(spots: Floats) -> float:
        return link(lambda person: ((spots - spots[person]) ** 2).sum(1))

    found = {"anyone": 100 * float(np.mean([np.nanmean(line) for line in true.values()]))}
    found["a map of 1,000 people, the others placed on it"] = on(sampled(world, vectors))
    found["everyone drawn, from the vectors"] = on(drawn(world, vectors, trust=10**9))
    started = time.perf_counter()
    spots = drawn(world, vectors, trust=taste_map.VECTOR_TRACKS)
    seconds = time.perf_counter() - started
    found["everyone drawn, from both"] = on(spots)
    found["without a map: the closest vectors"] = link(lambda person: -(vectors @ vectors[person]))
    return found | {"seconds to draw": seconds}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--people", type=int, nargs="+", default=[1500, 5000])
    parser.add_argument("--albums", type=int, default=400)
    parser.add_argument("--probes", type=int, default=300)
    args = parser.parse_args()
    runs = [judge(populate(n, args.albums), args.probes) for n in args.people]
    print(
        f"| True link with the {NEXT_TO} people around, % | " + " | ".join(f"{n:,} people" for n in args.people) + " |"
    )
    print("| --- |" + " --- |" * len(runs))
    for name in runs[0]:
        print(f"| {name} | " + " | ".join(f"{run[name]:.1f}" for run in runs) + " |")


if __name__ == "__main__":
    main()
