"""The taste of each person as a short vector, learned from all the rankings. Pure functions, without the database.

A table with a line per person and a column per track is almost empty: two people with no track in common cannot be
compared in it. It is replaced by two small tables, people and tracks, whose product gives it back as well as possible.
People who love the same things end up close, even without any track in common, and so do the tracks loved by the same
people. This is the factorization of implicit feedback by alternating least squares (Hu, Koren and Volinsky, 2008).
The choices and the measures are in docs/ranking/vectors.md.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

Floats = NDArray[np.float32]
Ints = NDArray[np.int64]

DIMENSIONS = 32
# Ranking a track at all says that one knows it, hence rather likes it: as much as this many standard deviations.
KNOWN = 1.0
# How firmly a track nobody asked about is taken as unknown, against 1 for one that was ranked.
UNKNOWN_WEIGHT = 0.02
# Holds the vectors near zero: what few tracks or few people say stays small.
CAUTION = 15.0
SWEEPS = 10
# Opinions read at once: the memory needed is this, times the square of the dimensions.
_CHUNK = 20_000


@dataclass(frozen=True)
class Opinions:
    """One line per track that someone ranked. People, tracks and rankings are numbered from 0."""

    people: Ints
    tracks: Ints
    rankings: Ints
    love: Floats
    """In standard deviations of the ranking, see `love_in`."""


@dataclass(frozen=True)
class TasteSpace:
    """Where everyone is. It means something as a whole only: vectors learned another day are not comparable."""

    tracks: Floats
    overlap: Floats
    """Of the vectors of the tracks, see `place`."""
    shape: Floats
    """Turns what explains the rankings into directions of taste, see `_shape_of`."""
    people: Floats
    """Of length 1: the product of two of them is how close their tastes are, up to 1."""


def love_in(rankings: Ints, ratings: Floats, doubts: Floats) -> Floats:
    """`compatibility_service.opinions`, for many rankings at once. `rankings`: the one of each rating, from 0."""
    count = np.maximum(np.bincount(rankings), 1)
    mean = np.bincount(rankings, ratings) / count
    gaps = ratings - mean[rankings]
    variance = np.bincount(rankings, gaps**2) / np.maximum(count - 1, 1) + np.bincount(rankings, doubts**2) / count
    return (gaps / np.sqrt(variance)[rankings]).astype(np.float32)


def learn(opinions: Opinions, nb_people: int, nb_tracks: int, *, dimensions: int = DIMENSIONS) -> TasteSpace:
    """Each side is the exact answer when the other is known: solved in turn, they settle after a few sweeps."""
    tracks = np.random.default_rng(0).normal(0, 0.1, (nb_tracks, dimensions)).astype(np.float32)
    by_person = _Lines.group(opinions.people, opinions.tracks, opinions.love, nb_people)
    by_track = _Lines.group(opinions.tracks, opinions.people, opinions.love, nb_tracks)
    for _ in range(SWEEPS):
        people = _solve(by_person, tracks, overlap_of(tracks))
        tracks = _solve(by_track, people, overlap_of(people))
    overlap, shape = overlap_of(tracks), _shape_of(tracks, opinions)
    return TasteSpace(tracks, overlap, shape, unit(_solve(by_person, tracks, overlap) @ shape))


def _shape_of(tracks: Floats, opinions: Opinions) -> Floats:
    """What sets apart the songs of a same ranking, as a change of axes.

    Knowing the same music brings two people close, but it is not agreeing on it. With these axes, the angle between
    two people is the link between what they would think of the songs of an album: what the compatibility measures.
    """
    k = tracks.shape[1]
    count = np.maximum(np.bincount(opinions.rankings), 1)
    known = tracks[opinions.tracks]
    means = np.stack([np.bincount(opinions.rankings, column) for column in known.T], 1) / count[:, None]
    gaps = known - means[opinions.rankings]
    spread = (gaps.T @ gaps / len(gaps)).astype(np.float64)
    # Never quite flat, so that the root exists.
    return np.linalg.cholesky(spread + (1e-6 * np.trace(spread) / k + 1e-12) * np.eye(k)).astype(np.float32)


def place(love: Floats, known: Floats, overlap: Floats, shape: Floats) -> Floats:
    """The vector of one person, from what they think of tracks whose vectors are `known`: nothing is learned again.

    `overlap` and `shape`: of the space they enter.
    """
    line = _Lines.group(np.zeros(len(love), np.int64), np.arange(len(love)), love, 1)
    return unit(_solve(line, known, overlap) @ shape)[0]


def overlap_of(vectors: Floats) -> Floats:
    """What the tracks that someone did not rank weigh, all together: one small table instead of a walk through them."""
    return vectors.T @ vectors


@dataclass(frozen=True)
class _Lines:
    """The opinions of each person, or on each track, one after the other."""

    starts: Ints
    counts: Ints
    others: Ints
    love: Floats

    @classmethod
    def group(cls, lines: Ints, others: Ints, love: Floats, nb_lines: int) -> _Lines:
        order = np.argsort(lines, kind="stable")
        counts = np.bincount(lines, minlength=nb_lines)
        return cls(np.cumsum(counts) - counts, counts, others[order], love[order])


def _solve(lines: _Lines, known: Floats, overlap: Floats) -> Floats:
    """One small system of equations per line. Those of about the same length are solved together, hence fast."""
    k = known.shape[1]
    base = UNKNOWN_WEIGHT * overlap + CAUTION * np.eye(k, dtype=np.float32)
    answer = np.zeros((len(lines.counts), k), np.float32)
    order = np.argsort(lines.counts, kind="stable")
    order = order[lines.counts[order] > 0]
    while len(order):
        # From the longest: each block is a full table, whose shorter lines end with zeros.
        longest = lines.counts[order[-1]]
        cut = max(0, len(order) - max(1, _CHUNK // longest))
        block, order = order[cut:], order[:cut]
        at = lines.starts[block, None] + np.arange(longest)
        is_there = np.arange(longest) < lines.counts[block, None]
        at = np.where(is_there, at, 0)
        vectors = known[lines.others[at]] * is_there[:, :, None]
        left = base + (1 - UNKNOWN_WEIGHT) * (vectors.transpose(0, 2, 1) @ vectors)
        right = (KNOWN + lines.love[at])[:, None, :] @ vectors
        answer[block] = np.linalg.solve(left, right.transpose(0, 2, 1))[:, :, 0]
    return answer


def unit(vectors: Floats) -> Floats:
    """Only the direction is a taste: the length says how much was ranked."""
    return (vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-9)).astype(np.float32)


# Two people are said to share a taste when they are among this part of the pairs, the closest ones. A part and not a
# fixed angle: the fewer people, the closer everyone looks.
CLOSEST_PAIRS = 0.15


def close_from(crowd: Floats) -> float:
    """How close two people of the crowd must be to share a taste."""
    pairs = (crowd @ crowd.T)[~np.eye(len(crowd), dtype=bool)]
    return float(np.quantile(pairs, 1 - CLOSEST_PAIRS))


def company(people: Floats, crowd: Floats, close: float) -> Floats:
    """The part of the crowd that shares the taste of each person: small for a rare taste, large for a common one."""
    parts = [(people[i : i + 5000] @ crowd.T > close).mean(1) for i in range(0, len(people), 5000)]
    return np.concatenate(parts).astype(np.float32)
