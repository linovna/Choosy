"""How much two people agree on the same tracks. Pure functions, without the database."""

from bisect import bisect_left, bisect_right, insort
from collections.abc import Iterable, Mapping, Set
from dataclasses import dataclass
from itertools import groupby

MIN_TRACKS = 5
# In the top quarter of both rankings.
LOVED = 0.25
# Half of the ranking apart.
OPPOSED = 0.5


def count_pairs(mine: Mapping[int, float], theirs: Mapping[int, float]) -> tuple[int, int]:
    """Pairs of common tracks in the same order, then in opposite orders. A tie on either side does not count."""
    points = sorted((mine[t], theirs[t]) for t in mine.keys() & theirs.keys())
    same = opposite = 0
    below: list[float] = []  # their ratings for the tracks I rate strictly lower
    for _, group in groupby(points, key=lambda p: p[0]):
        ratings = [rating for _, rating in group]
        for rating in ratings:
            same += bisect_left(below, rating)
            opposite += len(below) - bisect_right(below, rating)
        for rating in ratings:
            insort(below, rating)
    return same, opposite


def ranks(ratings: Mapping[int, float], among: Set[int]) -> dict[int, int]:
    """Place of each track among these, 1 for the best. `ratings` are in the order of the playlist page."""
    return {track_id: i for i, track_id in enumerate((t for t in ratings if t in among), start=1)}


@dataclass
class Agreement:
    share: float
    """Of the pairs of tracks, those that both put in the same order."""
    tracks: set[int]
    loved: list[int]
    """Near the top for both, best first."""
    opposed: list[tuple[int, int, int]]
    """Track, my place and theirs, furthest apart first."""


def compare(rankings: Iterable[tuple[Mapping[int, float], Mapping[int, float]]]) -> Agreement | None:
    """
    My ratings and theirs, for each playlist we both rank, in the order of the playlist page. None when there is not
    enough in common.
    """
    same = opposite = 0
    tracks: set[int] = set()
    loved: dict[int, float] = {}
    opposed: dict[int, tuple[float, int, int]] = {}
    for mine, theirs in rankings:
        common = mine.keys() & theirs.keys()
        if len(common) < MIN_TRACKS:
            continue
        tracks |= common
        s, o = count_pairs(mine, theirs)
        same, opposite = same + s, opposite + o
        my_ranks, their_ranks = ranks(mine, common), ranks(theirs, common)
        for track_id in common:
            places = my_ranks[track_id], their_ranks[track_id]
            worst, gap = max(places) / len(common), abs(places[0] - places[1]) / len(common)
            if worst <= LOVED:
                loved[track_id] = min(worst, loved.get(track_id, 1))
            if gap >= OPPOSED:
                opposed[track_id] = max((gap, *places), opposed.get(track_id, (0, 0, 0)))
    if same + opposite == 0:
        return None
    return Agreement(
        share=same / (same + opposite),
        tracks=tracks,
        loved=sorted(loved, key=lambda t: (loved[t], t)),
        opposed=[(t, *opposed[t][1:]) for t in sorted(opposed, key=lambda t: (-opposed[t][0], t))],
    )
