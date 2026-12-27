from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.matchups import TrackInMatchup
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic


class DividingDuel(BaseModel):
    """A duel of one of the current user's rankings on which people are divided: their friends, or else everyone."""

    playlist_id: int
    track_a: TrackInMatchup
    track_b: TrackInMatchup
    friends_a: list[UserSummary] = Field(description="The friends who prefer the first track, the closest taste first")
    friends_b: list[UserSummary]
    share_a: float | None = Field(
        description="Of everyone, how many prefer the first track, 0 to 1. Null when it is about friends"
    )
    chosen: Literal["A", "B"] | None = Field(description="What the current user answered today")
    comparison_id: int | None = Field(description="Their answer, as long as it can be undone")


class LovedSong(BaseModel):
    """What a friend puts first in a ranking that the current user does not have."""

    friend: UserSummary
    track: TrackPublic
    playlist_id: int = Field(description="The ranking of this friend, which the current user may open")
    kind: Literal["album", "playlist"]
    deezer_id: int
    title: str = Field(description="Of the album or the playlist")


class HomeToday(BaseModel):
    duel: DividingDuel | None
    song: LovedSong | None
