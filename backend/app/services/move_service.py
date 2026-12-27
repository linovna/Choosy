"""What an answer changed in a ranking, as the ranking itself then shows it. Pure functions, without database access."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

# How many tracks are shown on each side of the one that moved.
REACH = 3

# A ranking, best first: its tracks and their ratings.
Standing = Sequence[tuple[int, float]]


@dataclass(frozen=True)
class Placed:
    track_id: int
    rating_before: float
    rating: float
    # From 1, among all the tracks, as on the page of the ranking.
    place_before: int
    place: int
    matches_played: int


@dataclass(frozen=True)
class Move:
    # The preferred track; after a "can't choose", the one of the two that gained the most.
    track_id: int
    # That track, those around its new place and the other one of the duel, best first.
    around: list[Placed]


def find_move(
    before: Standing, after: Standing, played: Mapping[int, int], pair: tuple[int, int], answer: int
) -> Move | None:
    """``answer``: above 0 when the first of the ``pair`` was preferred, under 0 for the second one."""
    was = {track_id: (place, rating) for place, (track_id, rating) in enumerate(before, 1)}
    placed = {
        track_id: Placed(track_id, was[track_id][1], rating, was[track_id][0], place, played[track_id])
        for place, (track_id, rating) in enumerate(after, 1)
        if track_id in was
    }
    # One of them may have left the ranking while its duel was on screen.
    if not placed.keys() >= {*pair}:
        return None
    first, second = (placed[t] for t in pair)
    rose = first.rating - first.rating_before >= second.rating - second.rating_before
    chosen = first if answer > 0 or (answer == 0 and rose) else second
    around = [p for p in placed.values() if abs(p.place - chosen.place) <= REACH or p.track_id in pair]
    return Move(chosen.track_id, around)
