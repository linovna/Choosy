"""Which duel divides people most. Pure functions, without database access. The rules: docs/ranking-rules.md."""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from datetime import date

import choosy_native  # compiled from native/, see its README

from app.services.rating_service import SETTLED_FROM, TrackRating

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


def divisions(
    playlist_id: int, mine: Ratings, people: Mapping[int, Ratings], *, played: Collection[frozenset[int]] = ()
) -> list[Division]:
    """Every duel of my ranking with someone in each camp. ``people``: of each, the tracks well placed in their ranking.

    Neither a duel ``played`` lately, nor one that my ranking has already settled: it must still teach something.
    """
    placed = Counter(track_id for ratings in people.values() for track_id in ratings if track_id in mine)
    tracks = sorted((t for t in placed if placed[t] >= 2), key=lambda t: (-placed[t], t))[:MOST_TRACKS]
    in_order, names = sorted(tracks), list(people)
    # In Rust, `native/src/divisions.rs`: every pair of songs, for each person. A preference that the doubts could
    # explain puts nobody in a camp.
    found = choosy_native.divided(in_order, mine, list(people.values()), settled_from=SETTLED_FROM)
    return [
        Division(playlist_id, pair, ([names[i] for i in first], [names[i] for i in second]), hesitation)
        for a, b, first, second, hesitation in found
        if frozenset(pair := (in_order[a], in_order[b])) not in played
    ]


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
