"""A flat map of the tastes: who is close is close on it. Pure functions, without the database.

This is t-SNE (van der Maaten and Hinton, 2008), written out: everyone attracts the people closest to them, and pushes
everybody else away a little, until it settles. Only neighbours mean something: neither the axes nor the distance
between two far groups do. What reads everyone over and over is in Rust, in `native/`.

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
# People handled at once, to spare the memory: 100 MB for 100,000 people.
_BLOCK = 250
# How many people the line from the vectors to the opinions is drawn from, and how many pairs it takes.
_SAMPLE, _LEAST_PAIRS = 1000, 100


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
    loves, spreads = _lines(opinions, sources, count)
    sample = vectors[:_SAMPLE]
    base, slope = choosy_native.expected_link(sample @ sample.T, loves, spreads, _LEAST_PAIRS) or (0.0, 0.5)
    candidates = min(CANDIDATES, count - 1)
    kept = min(3 * NEIGHBOURS, candidates)
    settings = {
        "base": base,
        "slope": slope,
        "candidates": candidates,
        "kept": kept,
        "neighbours": NEIGHBOURS,
        "vector_tracks": VECTOR_TRACKS,
    }
    others, shares = np.empty((count, kept), np.int64), np.empty((count, kept), np.float32)
    for start in range(0, count, _BLOCK):
        block = slice(start, start + _BLOCK)
        close = vectors[block] @ vectors.T
        others[block], shares[block] = choosy_native.neighbours(close, start, loves, spreads, **settings)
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


# What each person has, one after the other: where theirs starts, then in which columns, and how much.
_Lines = tuple[Ints, Ints, Floats]


def _lines(opinions: Opinions, sources: Ints, nb_people: int) -> tuple[_Lines, _Lines]:
    """What it takes to compare what two people think of the music both ranked: their loves, and the spread of each
    of their rankings. A track is compared inside an album or a playlist: it has a column in each."""
    _, columns = np.unique(sources * (int(opinions.tracks.max()) + 1) + opinions.tracks, return_inverse=True)
    _, first, number = np.unique(opinions.rankings, return_index=True, return_inverse=True)
    freedom = np.maximum(np.bincount(number) - 1, 1)
    spread = np.bincount(number, opinions.love**2) / np.sqrt(freedom)
    return (
        _grouped(opinions.people, columns, opinions.love, nb_people),
        _grouped(opinions.people[first], sources[first], spread, nb_people),
    )


def _grouped(people: Ints, columns: Ints, values: Floats, nb_people: int) -> _Lines:
    order = np.argsort(people, kind="stable")
    starts = np.concatenate([[0], np.cumsum(np.bincount(people, minlength=nb_people))])
    return starts.astype(np.int64), columns[order].astype(np.int64), values[order].astype(np.float32)
