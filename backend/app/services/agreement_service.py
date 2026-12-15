"""How much two people agree on the same tracks. Pure functions, without the database."""

from bisect import bisect_left, bisect_right, insort
from collections.abc import Mapping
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


def ranks(ratings: Mapping[int, float], among: set[int]) -> dict[int, int]:
    """Place of each track, 1 for the best, in the order of the playlist page."""
    ordered = sorted(among, key=lambda t: (-ratings[t], t))
    return {track_id: i for i, track_id in enumerate(ordered, start=1)}
