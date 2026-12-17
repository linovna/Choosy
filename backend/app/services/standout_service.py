"""Which tracks stand out most of all the rankings of a person. Pure functions, without database access."""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Collection, Iterable
from dataclasses import dataclass

from app.core.ranking import FAVOURITES, FINALIST_ADVANTAGE, FINALISTS, FINALISTS_PER_RANKING
from app.services.rating_service import student_tail


@dataclass(frozen=True)
class Contender:
    """A track among the first ones of a ranking. ``song`` is the same for two versions of one recording."""

    track_id: int
    playlist_id: int
    song: tuple[str, str]
    chance: float


def standout_chance(
    rating: float, doubt: float, *, size: int, total: float, total_squares: float, total_doubt2: float
) -> float:
    """Chance that an ordinary ranking has a track as far ahead as this one: the lower, the more it stands out.

    The totals are those of the whole ranking, this track included: of the ratings, of their squares and of the squared
    doubts. The other tracks alone give the centre and the spread, so that the track cannot hide its own lead. Their
    doubts widen the spread: before many duels, the ratings are still close to each other and anything would stand out.

    Drawn once, the first of 100 is far rarer than the first of 12; drawn as many times as there are tracks, both are as
    common. The truth is taken in between, with the square root of their number: a long ranking helps, without deciding.
    """
    others = size - 1
    mean = (total - rating) / others
    squares = total_squares - rating**2 - others * mean**2
    variance = max(0.0, squares) / (others - 1) + (total_doubt2 - doubt**2) / others
    lead = (rating - mean) / math.sqrt(variance * (1 + 1 / others) + doubt**2)
    return 1 - (1 - student_tail(lead, others - 1)) ** math.sqrt(size)


def choose_finalists(
    contenders: Iterable[Contender], *, seated: Collection[int] = (), known: Collection[int] = ()
) -> list[Contender]:
    """Those that stand out most, a few for each ranking, after those that are ``seated`` whatever happens.

    ``known``: the tracks that already played in the final. They go before another version of the same song, and a
    newcomer must stand out clearly more to take their place.
    """

    def priority(c: Contender) -> tuple[bool, float, int]:
        return c.track_id not in seated, c.chance * (FINALIST_ADVANTAGE if c.track_id in known else 1), c.track_id

    best: dict[tuple[str, str], Contender] = {}
    for c in sorted(
        contenders, key=lambda c: (c.track_id not in seated, c.track_id not in known, c.chance, c.track_id)
    ):
        best.setdefault(c.song, c)
    chosen: list[Contender] = []
    per_ranking: Counter[int] = Counter()
    for c in sorted(best.values(), key=priority):
        if len(chosen) == FINALISTS:
            break
        if c.track_id in seated or per_ranking[c.playlist_id] < FINALISTS_PER_RANKING:
            per_ranking[c.playlist_id] += 1
            chosen.append(c)
    return chosen


def guess_favourites(contenders: Iterable[Contender]) -> list[int]:
    """Before any final: the track that stands out most in each ranking, then the second of each, and so on."""
    turns: Counter[int] = Counter()
    ordered: list[tuple[int, float, int]] = []
    songs: set[tuple[str, str]] = set()
    for c in sorted(contenders, key=lambda c: (c.chance, c.track_id)):
        if c.song not in songs:
            songs.add(c.song)
            ordered.append((turns[c.playlist_id], c.chance, c.track_id))
            turns[c.playlist_id] += 1
    return [track_id for *_, track_id in sorted(ordered)[:FAVOURITES]]
