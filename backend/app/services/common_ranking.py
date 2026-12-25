"""What everyone thinks of the tracks of an album, from the rankings each person made alone. Pure functions, without the
database.

Each ranking is a measure of the common taste, with its own doubt, and people really differ: this is a meta-analysis
with random effects. The rating of a track by a person is the common one, plus what this person thinks apart, plus the
error left by their duels. Why this reading, and what was rejected: docs/ranking/everyone.md.

The guesses are repeated in Rust, `native/src/common.rs`: they read each opinion of everyone 60 times.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass

import choosy_native  # compiled from native/, see its README
import numpy as np
from numpy.typing import NDArray

from app.services.rating_service import (
    LOGIT,
    PERSONAL_SPREAD,
    PERSONAL_WEIGHT,
    SPREAD,
    SPREAD_WEIGHT,
    START_RATING,
    TAIL_DEGREES,
    TrackRating,
)

SWEEPS = 30


@dataclass(frozen=True)
class Opinion:
    """The rating that one person gives a track. ``spread``: how far apart those of their ranking were expected."""

    rating: float
    doubt: float
    spread: float = SPREAD


@dataclass(frozen=True)
class CommonTrack:
    track: TrackRating
    score: float
    """How often someone taken at random prefers it to another track of the album, 0 to 1."""


def measure(
    ratings: NDArray[np.float64], doubts: NDArray[np.float64], spreads: NDArray[np.float64]
) -> tuple[NDArray[np.float64], NDArray[np.float64]]:
    """What duels say by themselves: a rating from the start, and how sure it is (1 / variance), zero for nothing.

    A rating is held near its start until the duels say otherwise, so those of someone who played little are all close
    to it. That hold is taken back here, or they would squash the gaps of everyone.
    """
    away, spread2 = ratings - START_RATING, spreads**2
    total = 1 / doubts**2
    hold = (TAIL_DEGREES + 1) / (TAIL_DEGREES + away**2 / spread2) / spread2
    said = total - hold
    says = said > 0.05 * total
    return np.where(says, away * total / np.where(says, said, 1), 0), np.where(says, said, 0)


def common_ranking(people: Iterable[Mapping[int, Opinion]], *, at_least: int) -> dict[int, CommonTrack]:
    """The common rating of each track that ``at_least`` people ranked, with its doubt and its score."""
    return common_ranking_of_rows(
        [
            (person, track_id, opinion.rating, opinion.doubt, opinion.spread)
            for person, opinions in enumerate(people)
            for track_id, opinion in opinions.items()
        ],
        at_least=at_least,
    )


def common_ranking_of_rows(
    rows: Sequence[tuple[int, int, float, float, float]], *, at_least: int
) -> dict[int, CommonTrack]:
    """The same, from one row for each opinion: who, the track, the rating, the doubt and the spread."""
    if not rows:
        return {}
    who, tracks, ratings, doubts, spreads = (np.array(column) for column in zip(*rows, strict=True))
    track_ids, tracks, counts = np.unique(tracks, return_inverse=True, return_counts=True)
    values, said = measure(*(column.astype(np.float64) for column in (ratings, doubts, spreads)))
    # A single opinion says nothing: only gaps have a meaning.
    _, people = np.unique(who, return_inverse=True)
    useful = (said > 0) & (np.bincount(people, said > 0)[people] > 1)
    order = np.flatnonzero(useful)[np.argsort(people[useful], kind="stable")]
    common, variances, personal2 = choosy_native.common_ratings(
        people[order],
        tracks[order],
        values[order],
        said[order],
        nb_tracks=len(track_ids),
        sweeps=SWEEPS,
        spread=SPREAD,
        spread_weight=SPREAD_WEIGHT,
        personal=PERSONAL_SPREAD,
        personal_weight=PERSONAL_WEIGHT,
        tail=TAIL_DEGREES,
    )
    shown = counts >= at_least
    nb_shown = int(shown.sum())
    if nb_shown < 2:
        return {}
    # Two people with the same common ratings still differ: the more they do, the closer to 50% the scores are.
    flat = LOGIT / math.sqrt(1 + math.pi / 8 * 2 * personal2 * LOGIT**2)
    chances = 1 / (1 + np.exp((common[shown] - common[shown][:, None]) * flat))
    # Without the track against itself, which is one chance out of two.
    scores = (chances.sum(1) - 0.5) / (nb_shown - 1)
    return {
        track_id: CommonTrack(TrackRating(START_RATING + rating, math.sqrt(variance)), score)
        for track_id, rating, variance, score in zip(
            *(column.tolist() for column in (track_ids[shown], common[shown], variances[shown], scores)), strict=True
        )
    }
