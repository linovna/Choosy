from __future__ import annotations

import random
from collections import Counter
from collections.abc import Callable, Collection, Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from itertools import count
from typing import TypeVar

from app.core.ranking import (
    DUELS_BEFORE_PAUSE,
    DUELS_PER_DOSE,
    FAVOURITE_BOOST,
    FAVOURITE_SHARE,
    LONG_PLAYLIST,
    MEETING_COST,
    PLACEMENT_MATCH_THRESHOLD,
    PODIUM_FROM,
    STABLE_SHARE,
    SURPRISE_CHANCE,
    WAIT_BEFORE_DUEL,
    is_provisional,
)


@dataclass(frozen=True)
class MatchmakingCandidate:
    """Minimal playlist-scoped snapshot used by the pure matcher."""

    track_id: int
    elo_rating: float
    matches_played: int


PairKey = tuple[int, int]
T = TypeVar("T")


def to_rest(skipped: Iterable[int], waiting: Iterable[PairKey], nb_tracks: int) -> set[int]:
    """The tracks to leave alone for now: those just skipped, and those of the duels ``waiting`` on the device.

    The latter only while half of the tracks are left: with fewer, the same pairs would come back for ever.
    """
    ahead = {track_id for pair in waiting for track_id in pair}
    return {*skipped, *(ahead if 2 * len(ahead) <= nb_tracks else ())}


def _pick_best(items: Iterable[T], key: Callable[[T], tuple], rng: random.Random) -> T:
    """Return the item with the lowest key, breaking exact ties at random.

    Without this, ties were broken by track id, i.e. by playlist order: on a fresh
    playlist (every track at the same rating) neighbouring tracks, often from the
    same album, always met first.
    """
    best: list[T] = []
    best_key: tuple | None = None
    for item in items:
        k = key(item)
        if best_key is None or k < best_key:
            best, best_key = [item], k
        elif k == best_key:
            best.append(item)
    return rng.choice(best)


def _canonical_pair_key(track_a_id: int, track_b_id: int) -> PairKey:
    return (track_a_id, track_b_id) if track_a_id <= track_b_id else (track_b_id, track_a_id)


class DuelSession:
    """The duels one person just played in a playlist, oldest first, and how much they repeat the same tracks.

    They are counted in doses. In the first one, a track plays ``DUELS_PER_DOSE`` duels at most and a pair meets
    once; each dose after it allows as much again. In a stable playlist, a provisional track may play more against
    stable ones, after the waits of ``WAIT_BEFORE_DUEL``.

    A pause comes before each new dose or, from ``long_from`` tracks, every ``DUELS_BEFORE_PAUSE`` duels whatever the
    doses: never both, or the end of a dose could bring a second pause at once. A dose does not end before the podium
    is there: when its last pairs do not fit, one more duel completes it.

    ``matches_played`` gives the duels of each track as they are now, those of the session included.
    """

    def __init__(
        self,
        duels: Sequence[PairKey] = (),
        matches_played: Mapping[int, int] | None = None,
        long_from: int = LONG_PLAYLIST,
    ) -> None:
        self._duels_of: Counter[int] = Counter()
        self._meetings: Counter[PairKey] = Counter()
        self._last_duel: dict[int, int] = {}
        # How many, those skipped and those that wait on the device included.
        self.played = 0
        # Back to the start of the session, then forward again: whether a track was new is known duel by duel.
        self._matches = Counter(matches_played or {})
        self._matches.subtract(track_id for duel in duels for track_id in duel)
        ranked = matches_played or {}
        self._nb_tracks = len(ranked)
        self._is_long = self._nb_tracks >= long_from
        self._stable = sum(not is_provisional(self._matches[track_id]) for track_id in ranked)
        # Placement duels played in the playlist, for the podium.
        self._placed = sum(min(self._matches[track_id], PLACEMENT_MATCH_THRESHOLD) for track_id in ranked)
        # The dose these duels have reached.
        self.dose = 1
        for duel in duels:
            if self._has_podium():
                self.dose = max(self.dose, self._dose_of(*duel))
            self.played += 1
            self._meetings[_canonical_pair_key(*duel)] += 1
            for track_id in duel:
                self._duels_of[track_id] += 1
                was_provisional = is_provisional(self._matches[track_id])
                self._matches[track_id] += 1
                if was_provisional and track_id in ranked:
                    self._placed += 1
                if was_provisional and not is_provisional(self._matches[track_id]):
                    self._stable += 1
                self._last_duel[track_id] = self.played
        # These played the last two duels: a third in a row would be too much.
        self.tired = frozenset(duels[-1]) & frozenset(duels[-2]) if len(duels) >= 2 else frozenset()

    def has_room(self, track_id: int, dose: int) -> bool:
        return self._duels_of[track_id] < dose * DUELS_PER_DOSE

    def may_exceed(self, track_id: int) -> bool:
        """Whether a track may play past its dose now, if its opponent is stable."""
        if self._stable < STABLE_SHARE * self._nb_tracks:
            return False
        since = self.played - self._last_duel.get(track_id, 0)
        return is_provisional(self._matches[track_id]) and since >= WAIT_BEFORE_DUEL.get(
            self._duels_of[track_id] + 1, 0
        )

    def met_enough(self, dose: int) -> set[PairKey]:
        """The pairs that cannot meet again in this dose."""
        return {pair for pair, meetings in self._meetings.items() if meetings >= dose}

    def pauses_before(self, track_a_id: int, track_b_id: int) -> bool:
        """Whether to suggest something else before this duel."""
        if self._is_long:
            return self.played > 0 and self.played % DUELS_BEFORE_PAUSE == 0
        return self._has_podium() and self._dose_of(track_a_id, track_b_id) > self.dose

    def _has_podium(self) -> bool:
        """Same rule as the progress of the playlist; two tracks never have a podium to wait for."""
        return self._nb_tracks < 3 or self._placed >= PODIUM_FROM * PLACEMENT_MATCH_THRESHOLD * self._nb_tracks

    def _dose_of(self, track_a_id: int, track_b_id: int) -> int:
        """The first dose that allows this duel."""

        def needed(track_id: int, opponent_id: int) -> int:
            if not is_provisional(self._matches[opponent_id]) and self.may_exceed(track_id):
                return 1
            return self._duels_of[track_id] // DUELS_PER_DOSE + 1

        return max(
            needed(track_a_id, track_b_id),
            needed(track_b_id, track_a_id),
            self._meetings[_canonical_pair_key(track_a_id, track_b_id)] + 1,
        )


class MatchmakingService:
    """Pure pairing logic for ranking sessions.

    The priority rules are deterministic; only exact ties are broken at random. ``surprise`` is how often they are
    set aside for a random pair, within the dose.
    ``resting``: the tracks skipped a moment ago.
    ``meetings_of`` gives, for one track, how many times it ever met each other one.
    Pass a seeded ``random.Random`` to make a sequence reproducible.
    """

    @staticmethod
    def select_matchup(
        candidates: list[MatchmakingCandidate],
        meetings_of: Callable[[int], Mapping[int, int]] = lambda _track_id: {},
        rng: random.Random | None = None,
        session: DuelSession | None = None,
        resting: Collection[int] = (),
        surprise: float = SURPRISE_CHANCE,
    ) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
        if len(candidates) < 2:
            return None
        rng = rng or random.Random()
        session = session or DuelSession()

        surprised = rng.random() < surprise

        # Never three duels in a row for a track, nor one just skipped, unless too few others are left to make a pair.
        rested = [c for c in candidates if c.track_id not in session.tired]
        if len(rested) < 2:
            rested = candidates
        known = [c for c in rested if c.track_id not in resting]
        if len(known) >= 2:
            rested = known

        by_rating = sorted(candidates, key=lambda c: (-c.elo_rating, rng.random()))
        favourites = {c.track_id for c in by_rating[: max(2, int(len(candidates) * FAVOURITE_SHARE))]}

        # The earliest dose that still has a pair.
        for dose in count(1):
            fresh = [c for c in rested if session.has_room(c.track_id, dose)]
            extra = [c for c in rested if not session.has_room(c.track_id, dose) and session.may_exceed(c.track_id)]
            excluded = session.met_enough(dose)
            pair = _draw_among(fresh, excluded, rng) if surprised else None
            pair = pair or _select_among(fresh, extra, favourites, excluded, meetings_of, rng)
            if pair:
                return pair


def _draw_among(
    tracks: list[MatchmakingCandidate], excluded: set[PairKey], rng: random.Random
) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
    """A random track against a random opponent, or None if it has none left."""
    if not tracks:
        return None
    track = rng.choice(tracks)
    opponents = [
        c
        for c in tracks
        if c.track_id != track.track_id and _canonical_pair_key(track.track_id, c.track_id) not in excluded
    ]
    return (track, rng.choice(opponents)) if opponents else None


def _select_among(
    fresh: list[MatchmakingCandidate],
    extra: list[MatchmakingCandidate],
    favourites: set[int],
    excluded: set[PairKey],
    meetings_of: Callable[[int], Mapping[int, int]],
    rng: random.Random,
) -> tuple[MatchmakingCandidate, MatchmakingCandidate] | None:
    """The track that played least against the closest rating, or None if no pair is left.

    An ``extra`` track only meets a stable one that is ``fresh``.
    """
    stable = [c for c in fresh if not is_provisional(c.matches_played)]

    def opponents(track: MatchmakingCandidate, pool: list[MatchmakingCandidate]) -> Iterator[MatchmakingCandidate]:
        return (
            c
            for c in pool
            if c.track_id != track.track_id and _canonical_pair_key(track.track_id, c.track_id) not in excluded
        )

    # Provisional tracks first; those still in their dose come before those that go past it.
    for tracks, pool in (
        ([c for c in fresh if is_provisional(c.matches_played)], fresh),
        (extra, stable),
        (fresh, fresh),
    ):
        ready = [c for c in tracks if next(opponents(c, pool), None)]
        if ready:
            seed = _pick_best(
                ready,
                key=lambda c: (c.matches_played / (FAVOURITE_BOOST if c.track_id in favourites else 1),),
                rng=rng,
            )
            met = meetings_of(seed.track_id)
            opponent = _pick_best(
                opponents(seed, pool),
                key=lambda c: (
                    abs(seed.elo_rating - c.elo_rating) + MEETING_COST * met.get(c.track_id, 0),
                    c.matches_played,
                ),
                rng=rng,
            )
            return seed, opponent
    return None
