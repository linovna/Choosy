"""What everyone thinks of the tracks of an album. Pure functions, without the database."""

from bisect import bisect_left, bisect_right
from collections import defaultdict
from collections.abc import Iterable, Mapping


def preferred_share(ratings: Mapping[int, float]) -> dict[int, float]:
    """For one person, the share of the other tracks that each one beats, 0 to 1. A tie is half a win."""
    others = len(ratings) - 1
    if others < 1:
        return {}
    ordered = sorted(ratings.values())
    # The track itself is among its ties, hence the 1 taken away.
    return {t: (bisect_left(ordered, r) + bisect_right(ordered, r) - 1) / 2 / others for t, r in ratings.items()}


def common_scores(people: Iterable[Mapping[int, float]], *, at_least: int) -> dict[int, float]:
    """
    The mean of these shares, one voice per person however many duels they played; only for the tracks that
    `at_least` people ranked. Places, not ratings: those of two people are not on the same scale.
    """
    shares: dict[int, list[float]] = defaultdict(list)
    for ratings in people:
        for track_id, share in preferred_share(ratings).items():
            shares[track_id].append(share)
    return {track_id: sum(s) / len(s) for track_id, s in shares.items() if len(s) >= at_least}
