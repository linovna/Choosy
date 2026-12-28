"""Which duel divides people most. Pure functions, without database access. The rules: docs/ranking-rules.md."""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from datetime import date
from itertools import combinations

from app.services.rating_service import TrackRating, are_settled

# In a long playlist, those that the most people placed: each pair of songs is looked at.
MOST_TRACKS = 40
# The best duels are shown one day after the other.
IN_TURN = 5

Pair = tuple[int, int]
Ratings = Mapping[int, TrackRating]


@dataclass(frozen=True)
class Division:
    playlist_id: int
    pair: Pair
    camps: tuple[list[int], list[int]]
    """Those who prefer the first track, then the second."""
    hesitation: float
    """How far apart the two are for me, in doubts: with less, my answer teaches more."""

    @property
    def least(self) -> int:
        return min(map(len, self.camps))

    @property
    def share(self) -> float:
        """Of those who chose, how many prefer the first track."""
        first, second = map(len, self.camps)
        return first / (first + second)

    @property
    def rank(self) -> tuple[float, ...]:
        """Lowest first: the smaller camp as large as possible, then two camps as equal as possible."""
        first, second = map(len, self.camps)
        return -self.least, abs(first - second), self.hesitation, self.playlist_id, *self.pair


def side_of(a: TrackRating, b: TrackRating) -> int | None:
    """0 when the first is clearly preferred, 1 for the second, None when the doubts could explain the gap."""
    gap = a.rating - b.rating
    return None if abs(gap) <= math.hypot(a.doubt, b.doubt) else int(gap < 0)


def divisions(
    playlist_id: int, mine: Ratings, people: Mapping[int, Ratings], *, played: Collection[frozenset[int]] = ()
) -> list[Division]:
    """Every duel of my ranking with someone in each camp. ``people``: of each, the tracks well placed in their ranking.

    Neither a duel ``played`` lately, nor one that my ranking has already settled: it must still teach something.
    """
    placed = Counter(track_id for ratings in people.values() for track_id in ratings if track_id in mine)
    tracks = sorted((t for t in placed if placed[t] >= 2), key=lambda t: (-placed[t], t))[:MOST_TRACKS]
    found = []
    for a, b in combinations(sorted(tracks), 2):
        if frozenset((a, b)) in played or are_settled(mine[a], mine[b]):
            continue
        camps: tuple[list[int], list[int]] = ([], [])
        for person, ratings in people.items():
            if a in ratings and b in ratings and (side := side_of(ratings[a], ratings[b])) is not None:
                camps[side].append(person)
        if camps[0] and camps[1]:
            gap = abs(mine[a].rating - mine[b].rating) / math.hypot(mine[a].doubt, mine[b].doubt)
            found.append(Division(playlist_id, (a, b), camps, gap))
    return found


def division_of_the_day(found: Iterable[Division], day: date, *, last: Pair | None = None) -> Division | None:
    """One of the best, another each day. ``last``: the one shown before, which only comes back when it is alone."""
    best: list[Division] = []
    seen: set[int] = set()
    for division in sorted(found, key=lambda d: d.rank):
        # Two friends against two are not worth waiting for when ten are divided elsewhere.
        if len(best) == IN_TURN or (best and 2 * division.least < best[0].least):
            break
        if seen.isdisjoint(division.pair):
            seen.update(division.pair)
            best.append(division)
    others = [d for d in best if d.pair != last] or best
    return others[day.toordinal() % len(others)] if others else None
