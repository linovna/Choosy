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

import choosy_native  # compiled from native/, see its README

from app.services.rating_service import (
    LOGIT,
    SETTINGS,
    SPREAD,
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

    places = {track_id: place for place, track_id in enumerate(counts)}
    # Where each ranking stands, then each track, then how much people differ, in turn: `native/src/common_ranking.rs`.
    found, personal2 = choosy_native.agreed(
        [[(places[track_id], *measured) for track_id, measured in ranking.items()] for ranking in rankings],
        len(places),
        sweeps=SWEEPS,
        settings=SETTINGS,
    )

    # Two people with the same common ratings still differ: the more they do, the closer to 50% the scores are.
    flat = LOGIT / math.sqrt(1 + math.pi / 8 * 2 * personal2 * LOGIT**2)
    shown = {t: (rating, doubt2) for t, (rating, doubt2) in zip(places, found, strict=True) if counts[t] >= at_least}
    return {
        track_id: CommonTrack(
            TrackRating(START_RATING + rating, math.sqrt(doubt2)),
            sum(sigmoid((rating - other) * flat) for t, (other, _) in shown.items() if t != track_id)
            / (len(shown) - 1),
        )
        for track_id, (rating, doubt2) in shown.items()
        if len(shown) > 1
    }
