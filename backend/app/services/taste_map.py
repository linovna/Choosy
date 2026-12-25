"""A flat map of the tastes: who is close is close on it. Pure functions, without the database.

This is t-SNE (van der Maaten and Hinton, 2008), written out, its steps in Rust: everyone attracts the people closest
to them, and pushes everybody else away a little, until it settles. Only neighbours mean something: neither the axes
nor the distance between two far groups do.

Everyone is drawn, however many they are. Comparing everyone with everyone at each step would not go beyond a few
thousand, so only close people attract each other, and the push of all the others is read on a grid, where it is a
convolution (Linderman et al., 2019). The time then grows as the number of people, not as its square.
"""

from __future__ import annotations

from dataclasses import dataclass

import choosy_native  # compiled from native/, see its README
import numpy as np
from numpy.typing import NDArray

from app.services.taste_model import Floats, Ints, Opinions

# How many neighbours count for each person, about. Beyond three times as many, they no longer weigh anything.
NEIGHBOURS = 30
# Among whom they are looked for: the closest vectors.
CANDIDATES = 240
# The vectors are believed as firmly as this many tracks that both people rated without any doubt.
VECTOR_TRACKS = 40
STEPS = 400
# At first, groups are pulled tighter than they are, so that they can cross each other.
EARLY_STEPS, EARLY_PULL = 120, 12.0
# Side of a cell of the grid. The push changes over a distance of about one.
CELL = 0.5
# People handled at once, to spare the memory.
_BLOCK = 250
# How many people the line of `_expected` is drawn from.
_SAMPLE = 1000


@dataclass(frozen=True)
class Pull:
    """Who attracts whom, and how much, as a share of all: each pair is there in both ways."""

    one: Ints
    other: Ints
    share: Floats


def pulls(vectors: Floats, opinions: Opinions, sources: Ints) -> Pull:
    """From how close people are: what the vectors expect, corrected by what they think of the music they share.

    The vectors see everything that each one ranks, but from afar. The compatibility sees only what two people share,
    but closely. Both together are nearer to the true tastes than either (docs/ranking/vectors.md).

    `vectors`: unit, one for each person. `sources`: for each opinion, the album or playlist it is about, the same for
    all who rank it.
    """
    count = len(vectors)
    shared = _Shared.group(opinions, sources, count)
    expected = _expected(vectors, shared)
    nb_candidates = min(CANDIDATES, count - 1)
    kept = min(3 * NEIGHBOURS, nb_candidates)
    others, shares = np.empty((count, kept), np.int64), np.empty((count, kept), np.float32)
    for start in range(0, count, _BLOCK):
        people = np.arange(start, min(start + _BLOCK, count))
        close = vectors[people] @ vectors.T
        close[np.arange(len(people)), people] = -np.inf
        near = np.argpartition(-close, nb_candidates - 1, axis=1)[:, :nb_candidates]
        link = _link(np.take_along_axis(close, near, 1), *shared.between(people, near), expected)
        best = np.argpartition(-link, kept - 1, axis=1)[:, :kept]
        others[people] = np.take_along_axis(near, best, 1)
        shares[people] = _shares(1 - np.take_along_axis(link, best, 1))
    one, other, share = np.repeat(np.arange(count), kept), others.ravel(), shares.ravel() / (2 * count)
    seen = share > 1e-4 / (2 * count)
    one, other, share = one[seen], other[seen], share[seen]
    order = np.argsort(np.concatenate([one, other]), kind="stable")
    return Pull(
        np.concatenate([one, other])[order], np.concatenate([other, one])[order], np.concatenate([share, share])[order]
    )


def draw(vectors: Floats, pull: Pull, start: Floats | None = None) -> Floats:
    """`start`: the places on the previous map. The new one is drawn in full, and as true as without it, but the groups
    stay where one is used to seeing them."""
    if start is None:
        # The two directions along which people differ most: the map is the same each time, large groups well apart.
        centred = vectors - vectors.mean(0)
        axes = np.linalg.eigh(centred.T @ centred)[1][:, :-3:-1]
        # Which way an axis goes is free: always the same one.
        start = centred @ (axes * np.sign(axes[np.abs(axes).argmax(0), [0, 1]]))
    # All close together: from there, anyone can still go anywhere.
    spots = (start / max(float(start.std()), 1e-9)).astype(np.float64)
    spots = _moved(spots, pull)
    return (spots / np.abs(spots).max()).astype(np.float32)


def _moved(spots: NDArray[np.float64], pull: Pull) -> NDArray[np.float64]:
    """The steps themselves, in Rust: `native/src/taste_map.rs`."""
    starts = np.searchsorted(pull.one, np.arange(len(spots) + 1))
    settings = {"steps": STEPS, "early_steps": EARLY_STEPS, "early_pull": EARLY_PULL, "cell": CELL}
    return choosy_native.moved(spots, starts, pull.other, pull.share, **settings)


def settle(vectors: Floats, among: Floats, spots: Floats, *, nearest: int = 12) -> Floats:
    """The place of each vector on a map already drawn: where most of those it resembles are.

    Not between all of them: halfway from two groups there is a third one, which it has nothing to do with.
    """
    places = np.empty((len(vectors), 2), np.float32)
    for start in range(0, len(vectors), 5000):
        close = vectors[start : start + 5000] @ among.T
        best = np.argpartition(-close, min(nearest, len(among)) - 1, axis=1)[:, :nearest]
        weight = np.exp(25 * np.take_along_axis(close, best, 1))
        there = spots[best]
        around = np.exp(-((there[:, :, None] - there[:, None]) ** 2).sum(3) / (2 * 0.06**2))
        middle = (around * weight[:, None]).sum(2).argmax(1)
        weight = weight * around[np.arange(len(best)), middle]
        weight /= weight.sum(1, keepdims=True)
        places[start : start + 5000] = (weight[:, :, None] * there).sum(1)
    return places


def _link(close: Floats, likeness: Floats, weight: Floats, expected: tuple[float, float]) -> Floats:
    """`compatibility_service.compare`, which starts from what the vectors expect instead of from no link at all."""
    base, slope = expected
    return (likeness + VECTOR_TRACKS * np.clip(base + slope * close, -0.95, 0.95)) / (weight + VECTOR_TRACKS)


def _expected(vectors: Floats, shared: _Shared) -> tuple[float, float]:
    """The line from how close two vectors are to the link between the opinions, among people who share some music."""
    people = np.arange(min(len(vectors), _SAMPLE))
    close = vectors[people] @ vectors[people].T
    likeness, weight = shared.between(people, np.tile(people, (len(people), 1)))
    useful = (weight > 0) & ~np.eye(len(people), dtype=bool)
    if useful.sum() < 100:
        return 0.0, 0.5
    x, y, w = close[useful], likeness[useful] / weight[useful], weight[useful]
    mean_x, mean_y = np.average(x, weights=w), np.average(y, weights=w)
    slope = np.average((x - mean_x) * (y - mean_y), weights=w) / max(np.average((x - mean_x) ** 2, weights=w), 1e-9)
    # Never against the vectors, nor so steep that they would all say the same.
    slope = float(np.clip(slope, 0.2, 1.0))
    return float(mean_y - slope * mean_x), slope


def _shares(far: Floats) -> Floats:
    """Of the attraction of each person, the part of each neighbour."""
    wanted = np.log(min(NEIGHBOURS, max(2, far.shape[1] / 3)))
    far = (far - far.min(1, keepdims=True)).astype(np.float64)
    # How far each person looks, found by halving: those in a crowd look close by, the isolated ones far away.
    low, high = np.full((len(far), 1), 1e-4), np.full((len(far), 1), 1e6)
    for _ in range(40):
        reach = np.sqrt(low * high)
        share = np.exp(-far * reach)
        share /= share.sum(1, keepdims=True)
        entropy = -(share * np.log(np.maximum(share, 1e-300))).sum(1, keepdims=True)
        low, high = np.where(entropy > wanted, reach, low), np.where(entropy > wanted, high, reach)
    return share.astype(np.float32)


@dataclass(frozen=True)
class _Lines:
    """What each person has, one after the other: in which column, and how much."""

    starts: Ints
    counts: Ints
    columns: Ints
    values: Floats
    width: int

    @classmethod
    def group(cls, people: Ints, columns: Ints, values: Floats, nb_people: int) -> _Lines:
        order = np.argsort(people, kind="stable")
        counts = np.bincount(people, minlength=nb_people)
        return cls(np.cumsum(counts) - counts, counts, columns[order], values[order], int(columns.max()) + 1)

    def products(self, people: Ints, others: Ints) -> Floats:
        """Of each person with each of their `others`: the sum, over the columns both have, of the two values."""
        table = np.zeros((len(people), self.width), np.float32)
        counts = self.counts[people]
        table[np.repeat(np.arange(len(people)), counts), self.columns[_ranges(self.starts[people], counts)]] = (
            self.values[_ranges(self.starts[people], counts)]
        )
        pairs = others.ravel()
        counts = self.counts[pairs]
        at = _ranges(self.starts[pairs], counts)
        line = np.repeat(np.repeat(np.arange(len(people)), others.shape[1]), counts)
        found = table[line, self.columns[at]] * self.values[at]
        sums = np.bincount(np.repeat(np.arange(len(pairs)), counts), found, len(pairs))
        return sums.reshape(others.shape).astype(np.float32)


@dataclass(frozen=True)
class _Shared:
    """To compare what two people think of the music both ranked, for many pairs at once."""

    loves: _Lines
    spreads: _Lines

    @classmethod
    def group(cls, opinions: Opinions, sources: Ints, nb_people: int) -> _Shared:
        """A track is compared inside an album or a playlist: it has a column in each."""
        _, columns = np.unique(sources * (int(opinions.tracks.max()) + 1) + opinions.tracks, return_inverse=True)
        _, first, number = np.unique(opinions.rankings, return_index=True, return_inverse=True)
        freedom = np.maximum(np.bincount(number) - 1, 1)
        spread = np.bincount(number, opinions.love**2) / np.sqrt(freedom)
        return cls(
            _Lines.group(opinions.people, columns, opinions.love, nb_people),
            _Lines.group(opinions.people[first], sources[first], spread.astype(np.float32), nb_people),
        )

    def between(self, people: Ints, others: Ints) -> tuple[Floats, Floats]:
        """The likeness and the weight of `compatibility_service.SharedRanking`, over all they share."""
        return self.loves.products(people, others), self.spreads.products(people, others)


def _ranges(starts: Ints, counts: Ints) -> Ints:
    """Every index from each start, `counts` times, in a row."""
    return np.repeat(starts - (np.cumsum(counts) - counts), counts) + np.arange(int(counts.sum()))
