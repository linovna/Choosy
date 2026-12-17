"""What everyone thinks of the tracks of an album, from the rankings each person made alone. Pure functions, without the
database.

Each ranking is a measure of the common taste, with its own doubt, and people really differ: this is a meta-analysis
with random effects. The rating of a track by a person is the common one, plus what this person thinks apart, plus the
error left by their duels. Why this reading, and what was rejected: docs/ranking/everyone.md.
"""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Iterable, Mapping
from dataclasses import dataclass

from app.services.rating_service import (
    LOGIT,
    PERSONAL_SPREAD,
    PERSONAL_WEIGHT,
    SPREAD,
    SPREAD_WEIGHT,
    START_RATING,
    TAIL_DEGREES,
    TrackRating,
    sigmoid,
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


def measure(opinion: Opinion) -> tuple[float, float] | None:
    """What the duels of a person say by themselves: a rating from the start, and how sure it is (1 / variance).

    A rating is held near its start until the duels say otherwise, so those of someone who played little are all close
    to it. That hold is taken back here, or they would squash the gaps of everyone.
    """
    away, spread2 = opinion.rating - START_RATING, opinion.spread**2
    total = 1 / opinion.doubt**2
    hold = (TAIL_DEGREES + 1) / (TAIL_DEGREES + away**2 / spread2) / spread2
    said = total - hold
    if said <= 0.05 * total:
        return None
    return away * total / said, said


def common_ranking(people: Iterable[Mapping[int, Opinion]], *, at_least: int) -> dict[int, CommonTrack]:
    """The common rating of each track that ``at_least`` people ranked, with its doubt and its score."""
    counts: Counter[int] = Counter()
    rankings = []
    for opinions in people:
        counts.update(opinions.keys())
        found = {track_id: m for track_id, opinion in opinions.items() if (m := measure(opinion))}
        if len(found) > 1:
            rankings.append(found)

    common = dict.fromkeys(counts, 0.0)
    doubt2 = dict.fromkeys(counts, SPREAD**2)
    spread2, personal2 = SPREAD**2, PERSONAL_SPREAD**2
    for _ in range(SWEEPS):
        weights = dict.fromkeys(counts, 0.0)
        sums = dict.fromkeys(counts, 0.0)
        apart = 0.0
        for found in rankings:
            # Only gaps have a meaning: the level of a ranking is free, above all when it lacks some tracks.
            total = level = 0.0
            for track_id, (value, said) in found.items():
                weight = 1 / (1 / said + personal2)
                total += weight
                level += weight * (value - common[track_id])
            level /= total
            for track_id, (value, said) in found.items():
                weight = 1 / (1 / said + personal2)
                weights[track_id] += weight
                sums[track_id] += weight * (value - level)
                # What this person thinks apart, as far as their duels can tell it from an error.
                leaning = personal2 * weight * (value - level - common[track_id])
                apart += leaning**2 + personal2 * (1 - personal2 * weight)
        spread_total = 0.0
        for track_id in common:
            tail = (TAIL_DEGREES + 1) / (TAIL_DEGREES + common[track_id] ** 2 / spread2)
            hold = tail / spread2
            common[track_id] = sums[track_id] / (weights[track_id] + hold)
            doubt2[track_id] = 1 / (weights[track_id] + hold)
            spread_total += tail * (common[track_id] ** 2 + doubt2[track_id])
        personal2 = (PERSONAL_WEIGHT * PERSONAL_SPREAD**2 + apart) / (PERSONAL_WEIGHT + sum(map(len, rankings)))
        spread2 = (SPREAD_WEIGHT * SPREAD**2 + spread_total) / (SPREAD_WEIGHT + len(common))

    # Two people with the same common ratings still differ: the more they do, the closer to 50% the scores are.
    flat = LOGIT / math.sqrt(1 + math.pi / 8 * 2 * personal2 * LOGIT**2)
    shown = {t: r for t, r in common.items() if counts[t] >= at_least}
    return {
        track_id: CommonTrack(
            TrackRating(START_RATING + rating, math.sqrt(doubt2[track_id])),
            sum(sigmoid((rating - other) * flat) for t, other in shown.items() if t != track_id) / (len(shown) - 1),
        )
        for track_id, rating in shown.items()
        if len(shown) > 1
    }
