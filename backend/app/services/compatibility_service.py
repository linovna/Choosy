"""How compatible the tastes of two people are, from the music both ranked alone. Pure functions, without the database.

Ratings of two people are not on the same scale. So what someone thinks of a track is measured inside their own ranking:
how far it is from the mean, in standard deviations. +1 is clearly loved, 0 is ordinary, -1 is left behind. A place
would say less: between the 4th and the 8th of an album there is sometimes nothing, sometimes a gulf. The reasons
and the measures are in docs/ranking/compatibility.md.

`compare` gives every detail about two people. A list of people only shows a few of them: `compare_all` finds these for
everyone at once in Rust, `native/src/compatibility.rs`, by the same formulas. A change here goes there too.
"""

from __future__ import annotations

import math
import statistics
from collections.abc import Hashable, Iterable, Mapping
from dataclasses import dataclass
from typing import TypeVar

import choosy_native  # compiled from native/, see its README

from app.services.rating_service import TrackRating

# In each ranking, or the mean and the spread mean nothing.
MIN_TRACKS = 5
# What is believed before any comparison: tastes without any link, as firmly as this many well rated tracks.
PRIOR_TRACKS = 3
# Below this, as much is believed as is known: the figure can still move a lot.
SURE_FROM = 18
# How far from ordinary an opinion is for sure, its doubt taken away, before anything is said of it.
CLEAR = 0.25
# The same for the gap between two opinions.
CLEAR_GAP = 0.5

Ratings = Mapping[int, TrackRating]
Person = TypeVar("Person", bound=Hashable)
Key = TypeVar("Key", bound=Hashable)


@dataclass(frozen=True)
class Opinion:
    """Of someone on a track, in standard deviations of their ranking."""

    love: float
    doubt: float
    place: int


@dataclass(frozen=True)
class SharedTrack:
    track_id: int
    ranking: Hashable
    mine: Opinion
    theirs: Opinion

    @property
    def both_love(self) -> float:
        """How much both surely do: what the less convinced one thinks, at least."""
        return min(self.mine.love - self.mine.doubt, self.theirs.love - self.theirs.doubt)

    @property
    def both_leave(self) -> float:
        return min(-self.mine.love - self.mine.doubt, -self.theirs.love - self.theirs.doubt)

    @property
    def gap(self) -> float:
        """By how much I surely love it more, below zero if they do. Zero when the doubts could explain it."""
        gap = self.mine.love - self.theirs.love
        return math.copysign(max(0.0, abs(gap) - math.hypot(self.mine.doubt, self.theirs.doubt)), gap)


@dataclass(frozen=True)
class SharedRanking:
    """An album or a playlist that both ranked."""

    key: Hashable
    tracks: list[SharedTrack]
    """In my order."""
    score: float = 0.5

    @property
    def likeness(self) -> float:
        """High when both love, and leave behind, the same tracks. One that both find ordinary counts for nothing."""
        return sum(t.mine.love * t.theirs.love for t in self.tracks)

    @property
    def weight(self) -> float:
        """What it teaches, in tracks that both rated without any doubt."""
        freedom = len(self.tracks) - 1
        # Of the spread of each taste, the part that the duels have shown.
        mine = sum(t.mine.love**2 for t in self.tracks) / freedom
        theirs = sum(t.theirs.love**2 for t in self.tracks) / freedom
        return freedom * mine * theirs


@dataclass(frozen=True)
class Compatibility:
    score: float
    """Chance that both prefer the same of two tracks, 0 to 1: 0.5 without any link between their tastes."""
    is_sure: bool
    rankings: list[SharedRanking]
    """The closest tastes first."""
    tracks: list[SharedTrack]
    """Each once, with the clearest opinions if it is in several rankings."""

    @property
    def loved(self) -> list[SharedTrack]:
        return self._best(lambda t: t.both_love, CLEAR)

    @property
    def left(self) -> list[SharedTrack]:
        return self._best(lambda t: t.both_leave, CLEAR)

    @property
    def mine_only(self) -> list[SharedTrack]:
        """Above the ordinary for me, below for them."""
        return self._best(lambda t: t.gap if t.mine.love > 0 > t.theirs.love else 0, CLEAR_GAP)

    @property
    def theirs_only(self) -> list[SharedTrack]:
        return self._best(lambda t: -t.gap if t.theirs.love > 0 > t.mine.love else 0, CLEAR_GAP)

    @property
    def opposed(self) -> list[SharedTrack]:
        return sorted([*self.mine_only, *self.theirs_only], key=lambda t: (-abs(t.gap), t.track_id))

    def _best(self, measure, least: float) -> list[SharedTrack]:
        return sorted((t for t in self.tracks if measure(t) >= least), key=lambda t: (-measure(t), t.track_id))


def compare(
    rankings: Iterable[tuple[Hashable, Mapping[int, TrackRating], Mapping[int, TrackRating]]],
    *,
    min_tracks: int = MIN_TRACKS,
) -> Compatibility | None:
    """From a name, my ratings and theirs, for each ranking in common, in the order of its page. None without enough in
    common."""
    shared = []
    for key, mine, theirs in rankings:
        common = mine.keys() & theirs.keys()
        if len(common) < min_tracks:
            continue
        my_opinions = opinions({t: r for t, r in mine.items() if t in common})
        their_opinions = opinions({t: r for t, r in theirs.items() if t in common})
        shared.append(SharedRanking(key, [SharedTrack(t, key, o, their_opinions[t]) for t, o in my_opinions.items()]))
    weight = sum(r.weight for r in shared)
    if not weight:
        return None
    link = _bounded(sum(r.likeness for r in shared) / (weight + PRIOR_TRACKS))
    scored = []
    for r in shared:
        # One album says little by itself: it starts from what all of them say.
        own = _bounded((r.likeness + PRIOR_TRACKS * link) / (r.weight + PRIOR_TRACKS))
        scored.append(SharedRanking(r.key, r.tracks, same_order(own)))
    clearest: dict[int, SharedTrack] = {}
    for track in sorted((t for r in shared for t in r.tracks), key=lambda t: t.mine.doubt + t.theirs.doubt):
        clearest.setdefault(track.track_id, track)
    return Compatibility(
        score=same_order(link),
        is_sure=weight >= SURE_FROM,
        rankings=sorted(scored, key=lambda r: -r.score),
        tracks=list(clearest.values()),
    )


@dataclass(frozen=True)
class Likeness:
    """What a list of people shows of a `Compatibility`."""

    score: float
    loved: int | None
    """The track that both love most."""
    least: Hashable
    """The ranking on which they agree least."""
    least_score: float


def compare_all(mine: Mapping[Key, Ratings], people: Mapping[Person, Mapping[Key, Ratings]]) -> dict[Person, Likeness]:
    """With each person, from the ratings of their rankings, by the same names as mine. Those without enough in common
    are left out."""
    keys = list(mine)
    places = {key: place for place, key in enumerate(keys)}
    found = choosy_native.likenesses(
        [mine[key] for key in keys],
        [[(places[key], ratings) for key, ratings in theirs.items() if key in places] for theirs in people.values()],
        limits={"min_tracks": MIN_TRACKS, "prior_tracks": PRIOR_TRACKS, "clear": CLEAR},
    )
    return {
        person: Likeness(score, loved, keys[place], least)
        for person, likeness in zip(people, found, strict=True)
        if likeness
        for score, loved, (place, least) in [likeness]
    }


def opinions(ratings: Mapping[int, TrackRating]) -> dict[int, Opinion]:
    """``ratings``: best first.

    A rating still in doubt stays close to the others, so the ratings alone look less spread than the tastes are. The
    doubts give back what is missing: an opinion that few duels support is then small, instead of looking strong.
    """
    values = [r.rating for r in ratings.values()]
    mean = statistics.fmean(values)
    spread = math.sqrt(statistics.variance(values) + statistics.fmean(r.doubt**2 for r in ratings.values()))
    return {
        track_id: Opinion((r.rating - mean) / spread, r.doubt / spread, place)
        for place, (track_id, r) in enumerate(ratings.items(), start=1)
    }


def same_order(link: float) -> float:
    """Chance that two people put two tracks in the same order, from the correlation of their tastes (Sheppard)."""
    return 0.5 + math.asin(link) / math.pi


def _bounded(link: float) -> float:
    return max(-1.0, min(1.0, link))
