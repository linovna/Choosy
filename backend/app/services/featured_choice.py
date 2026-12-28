"""Which album everyone finds on Home for a week, and which song for a day: well-known music, that makes most people
want to play. Pure functions. The rules: docs/ranking-rules.md; how popular each one is: `scripts/popular_music.py`."""

from __future__ import annotations

import json
import math
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from typing import Any, Literal

from app.core.names import plain

POPULAR_MUSIC = Path(__file__).parent.parent / "assets" / "popular_music.json"

Kind = Literal["album", "track"]

# Before an artist comes back, in weeks for an album and in days for a song.
ARTIST_RESTS = 14
# Before the same music does: a year, or half of one.
MUSIC_RESTS: dict[Kind, int] = {"album": 52, "track": 180}
# What is of the same style as those just before and after is as much less likely.
NEIGHBOURS = 2
SAME_STYLE = 0.25
# Those that may be chosen, the most popular first.
MOST: dict[Kind, int] = {"album": 100, "track": 400}
# An album of the week is by an artist with as many fans on Deezer.
ARTIST_FANS = 1_000_000
# A longer album is as much less likely: it asks for many duels.
LONG_ALBUM, LONG = 20, 0.5
# A song of a well-known album is as much less likely than one known by itself.
NOT_A_HIT = 0.3


@dataclass(frozen=True)
class Music:
    """An album, or a song and the album that it leads to."""

    deezer_id: int
    title: str
    artist: str
    album_id: int
    album: str
    cover_url: str | None


@dataclass(frozen=True)
class Candidate(Music):
    style: str
    appeal: float
    """How much more likely than another one it is to be chosen."""


@dataclass(frozen=True)
class Shown:
    """What has its turn already, before or after the one to choose."""

    turn: int
    """The number of the week, or of the day."""
    deezer_id: int
    artist: str


def choose(
    kind: Kind, turn: int, candidates: Sequence[Candidate], shown: Iterable[Shown], draw: str = ""
) -> Candidate | None:
    """The same one each time it is asked with the same music around it, so that what comes next can be told ahead.

    `draw`: another draw for the same turn."""
    resting: set[int | str] = set()
    near: set[int] = set()
    for other in shown:
        gap = abs(other.turn - turn)
        if gap < MUSIC_RESTS[kind]:
            resting.add(other.deezer_id)
        if gap < ARTIST_RESTS:
            resting.add(plain(other.artist))
        if gap <= NEIGHBOURS:
            near.add(other.deezer_id)
    styles = {c.style for c in candidates if c.deezer_id in near and c.style}

    def weight(candidate: Candidate) -> float:
        return candidate.appeal * (SAME_STYLE if candidate.style in styles else 1.0)

    free = [c for c in candidates if not resting & {c.deezer_id, plain(c.artist)}]
    # A draw in which each has its own luck for this turn: another one more in the list changes nothing between them.
    return min(free, key=lambda c: -math.log(_luck(kind, turn, c.deezer_id, draw)) / weight(c), default=None)


def _luck(kind: Kind, turn: int, deezer_id: int, draw: str) -> float:
    """Between 0 and 1, neither included."""
    number = int.from_bytes(sha256(f"{kind} {turn} {deezer_id}{draw}".encode()).digest()[:6])
    return (number + 1) / (2**48 + 1)


@lru_cache
def candidates_for(kind: Kind) -> tuple[Candidate, ...]:
    measured = json.loads(POPULAR_MUSIC.read_text(encoding="utf-8"))
    found = (
        [_album(row) for row in measured["albums"]] if kind == "album" else [_song(row) for row in measured["songs"]]
    )
    return tuple(sorted(found, key=lambda c: (-c.appeal, c.deezer_id))[: MOST[kind]])


def _picture(row: dict[str, Any]) -> str:
    return f"https://cdn-images.dzcdn.net/images/cover/{row['cover']}/500x500-000000-80-0-0.jpg"


def _album(row: dict[str, Any]) -> Candidate:
    """Both count: a great album of someone little known, or a forgotten one of a star, makes fewer people play."""
    appeal = (row["fans"] * row["artist_fans"]) ** 0.25 * (LONG if row["nb_tracks"] > LONG_ALBUM else 1)
    return Candidate(
        row["id"], row["title"], row["artist"], row["id"], row["title"], _picture(row), row["style"], appeal
    )


def _song(row: dict[str, Any]) -> Candidate:
    """Whoever sings it: Deezer ranks each song up to a million, by how much it is listened to."""
    appeal = (row["rank"] / 1_000_000) ** 4 * (1 if row["is_hit"] else NOT_A_HIT)
    return Candidate(
        row["id"], row["title"], row["artist"], row["album_id"], row["album"], _picture(row), row["style"], appeal
    )
