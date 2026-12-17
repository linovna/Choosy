"""Finding who shares a taste among many people: which way of choosing whom to compare finds the closest ones?

DATABASE_URL=sqlite:// python -m simulations.vectors
"""

from __future__ import annotations

import argparse
import time
from dataclasses import dataclass

import numpy as np

from app.services import taste_model
from app.services.compatibility_service import MIN_TRACKS, PRIOR_TRACKS
from app.services.taste_model import Opinions, learn, unit

TRACKS_PER_ALBUM = 12
SHOWN = 4


@dataclass
class World:
    """People and albums in a hidden space of tastes: `styles` families, some much larger than the others."""

    opinions: Opinions
    doubt: float
    tastes: np.ndarray
    songs: np.ndarray
    style: np.ndarray
    size_of_style: np.ndarray
    nb_people: int
    nb_tracks: int


def populate(
    nb_people: int, nb_albums: int, seed: int = 0, *, styles: int = 12, hidden: int = 10, doubt: float = 0.45
) -> World:
    rng = np.random.default_rng(seed)
    centres = unit(rng.normal(size=(styles, hidden)))
    share = 1 / np.arange(1, styles + 1) ** 0.9
    share /= share.sum()
    style = rng.choice(styles, nb_people, p=share)
    tastes = unit(centres[style] + 0.22 * rng.normal(size=(nb_people, hidden)))
    albums = centres[rng.choice(styles, nb_albums, p=share)] + 0.25 * rng.normal(size=(nb_albums, hidden))
    fame = -0.9 * np.log(rng.permutation(nb_albums) + 1)
    # In an album, each song leans its own way, and some are better for everyone.
    songs = np.repeat(albums, TRACKS_PER_ALBUM, 0) + 0.55 * rng.normal(size=(nb_albums * TRACKS_PER_ALBUM, hidden))
    quality = 0.5 * rng.normal(size=len(songs))
    how_many = np.clip(rng.lognormal(1.3, 0.7, nb_people).astype(int), 1, 40)
    people, tracks, rankings, love = [], [], [], []
    nb_rankings = 0
    for start in range(0, nb_people, 500):
        block = slice(start, start + 500)
        wish = 4 * tastes[block] @ albums.T + fame + rng.gumbel(size=(len(tastes[block]), nb_albums))
        order = np.argpartition(-wish, 40, axis=1)[:, :40] if nb_albums > 40 else np.argsort(-wish, 1)
        order = np.take_along_axis(order, np.argsort(-np.take_along_axis(wish, order, 1), 1), 1)
        for i, row in enumerate(order):
            chosen = row[: how_many[start + i]]
            ids = (chosen[:, None] * TRACKS_PER_ALBUM + np.arange(TRACKS_PER_ALBUM)).ravel()
            true = 2 * songs[ids] @ tastes[start + i] + quality[ids] + 0.8 * rng.normal(size=len(ids))
            true = true.reshape(-1, TRACKS_PER_ALBUM)
            true = (true - true.mean(1, keepdims=True)) / true.std(1, keepdims=True)
            # Few duels: the ratings show a part of the taste, and the rest is in doubt.
            seen = (1 - doubt**2) * true + doubt * np.sqrt(1 - doubt**2) * rng.normal(size=true.shape)
            seen -= seen.mean(1, keepdims=True)
            people.append(np.full(len(ids), start + i))
            tracks.append(ids)
            rankings.append(nb_rankings + np.repeat(np.arange(len(chosen)), TRACKS_PER_ALBUM))
            nb_rankings += len(chosen)
            love.append(seen.ravel())
    opinions = Opinions(
        np.concatenate(people),
        np.concatenate(tracks),
        np.concatenate(rankings),
        np.concatenate(love).astype(np.float32),
    )
    return World(
        opinions, doubt, tastes, songs, style, np.bincount(style, minlength=styles) / nb_people, nb_people, len(songs)
    )


class Table:
    """The opinions as a table, people by tracks: too large for an application, handy to judge here."""

    def __init__(self, world: World) -> None:
        o = world.opinions
        self.love = np.zeros((world.nb_people, world.nb_tracks), np.float32)
        self.love[o.people, o.tracks] = o.love
        self.known = np.zeros_like(self.love)
        self.known[o.people, o.tracks] = 1

    def scores(self, person: int) -> tuple[np.ndarray, np.ndarray]:
        """With everyone: the link of the compatibility, then how many albums in common. As `compare` does."""
        mine = np.flatnonzero(self.known[person])
        love, known = self.love[:, mine], self.known[:, mine]
        common = known.sum(1)
        likeness = love @ self.love[person, mine]
        weight = (love**2).sum(1) * (known @ self.love[person, mine] ** 2) / np.maximum(common, 1)
        link = np.where(common >= MIN_TRACKS, likeness / (weight + PRIOR_TRACKS), -1)
        link[person] = -1
        common[person] = 0
        return np.clip(link, -1, 1), common / TRACKS_PER_ALBUM


def truth(world: World, person: int) -> np.ndarray:
    """The link between the true tastes, over the music that this person could rank."""
    near = np.argsort(-(world.songs @ world.tastes[person]))[: max(400, world.nb_tracks // 10)]
    opinions = world.songs[near] @ world.tastes.T
    opinions = opinions - opinions.mean(0)
    mine = opinions[:, person]
    link = opinions.T @ mine / np.maximum(np.linalg.norm(opinions, axis=0) * np.linalg.norm(mine), 1e-9)
    link[person] = np.nan
    return link


def judge(world: World, probes: int, compared: int, dimensions: int) -> dict[str, float]:
    table = Table(world)
    started = time.perf_counter()
    model = learn(world.opinions, world.nb_people, world.nb_tracks, dimensions=dimensions)
    seconds = time.perf_counter() - started
    vectors = model.people
    rng = np.random.default_rng(1)
    found: dict[str, list[float]] = {}
    crowd = vectors[:1000]
    company = taste_model.company(vectors, crowd, taste_model.close_from(crowd))
    alike = {}
    for person in rng.choice(world.nb_people, min(probes, world.nb_people), replace=False):
        true = truth(world, person)
        alike[person] = np.nanmean(true > 0.3)
        link, common = table.scores(person)
        near = vectors @ vectors[person]
        near[person] = -1
        by_count = np.argsort(-common, kind="stable")[:compared]
        by_vector = np.argsort(-near)[:compared]
        both = np.union1d(by_count[: compared // 2], by_vector[: compared // 2])

        def best(among, score):
            return among[np.argsort(-score[among], kind="stable")[:SHOWN]]

        everyone = np.arange(world.nb_people)
        apart = np.flatnonzero((common == 0) & (everyone != person))
        for name, people in {
            "anyone": rng.choice(world.nb_people, SHOWN),
            "music in common, then score": best(by_count, link),
            "vectors, then score": best(by_vector, link),
            "half each, then score": best(both, link),
            "everyone, then score": best(everyone, link),
            "vectors alone": by_vector[:SHOWN],
            "vectors alone, no music in common": best(apart, near),
            "vectors, then score and vector": best(by_vector, link + near),
            "everyone, the truth": np.argsort(-np.nan_to_num(true, nan=-1))[:SHOWN],
        }.items():
            found.setdefault(name, []).append(np.nanmean(true[people]))
    ranked = [p for p in alike if np.bincount(world.opinions.people)[p] >= 3 * TRACKS_PER_ALBUM]
    rarity = {"all": list(alike), "from three albums": ranked}
    return (
        {name: 100 * float(np.nanmean(v)) for name, v in found.items()}
        | {f"rarity, {who}": 100 * _same_order(company[p], [alike[i] for i in p]) for who, p in rarity.items()}
        | {"seconds to learn": seconds}
    )


def _same_order(a, b) -> float:
    """Between the ranks: 1 when both put everyone in the same order."""
    return float(np.corrcoef(*(np.argsort(np.argsort(side)) for side in (a, b)))[0, 1])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--people", type=int, nargs="+", default=[200, 1000, 3000, 10_000])
    parser.add_argument("--albums", type=int, default=400)
    parser.add_argument("--probes", type=int, default=200)
    parser.add_argument("--compared", type=int, default=60)
    parser.add_argument("--dimensions", type=int, default=taste_model.DIMENSIONS)
    args = parser.parse_args()
    runs = {n: judge(populate(n, args.albums), args.probes, args.compared, args.dimensions) for n in args.people}
    print("| Link with the four people shown, % | " + " | ".join(f"{n:,} people" for n in runs) + " |")
    print("| --- |" + " --- |" * len(runs))
    for name in runs[args.people[0]]:
        print(f"| {name} | " + " | ".join(f"{run[name]:.1f}" for run in runs.values()) + " |")


if __name__ == "__main__":
    main()
