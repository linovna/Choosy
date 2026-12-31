from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.groups import GroupMusic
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


class DayTrack(BaseModel):
    """Without its preview: nobody may rank it here, and Deezer renews the link every quarter of an hour."""

    track_id: int
    title: str
    artist: str
    cover_url: str | None


class SongOfTheDay(BaseModel):
    """The same for everyone on a given day, with what makes one line about it for the current user."""

    track: DayTrack
    album_id: int = Field(description="Its album on Deezer")
    title: str = Field(description="Of the album")
    friend: UserSummary | None = Field(description="Of the friends who rank this album, the one whose taste is closest")
    friend_place: int | None = Field(description="The place that this friend gives to the song")
    my_place: int | None = Field(description="The one that the current user gives it, once the album is ranked enough")
    like_title: str | None = Field(
        description="Without any of these places: a song that the current user puts among their first ones and that "
        "resembles this one"
    )
    like_place: int | None = Field(description="Its place in their ranking, 1 to 3")


class MovingTrack(BaseModel):
    track: TrackPublic
    place: int = Field(description="In the ranking now, 1 for the best")
    moved: int = Field(description="Places won in 7 days, negative when lost, 0 when it stayed")


class ActiveGroup(BaseModel):
    """A ranking of a group of the current user in which several members played lately, and which changed."""

    code: str = Field(description="The end of the address of the group")
    name: str
    people: list[UserSummary] = Field(description="A few of the members that the reader may see")
    nb_people: int
    music: GroupMusic
    moves: list[MovingTrack] = Field(
        description="What changed the most in the ranking, best first: three songs, if it has as many"
    )
    players: list[UserSummary] = Field(
        description="The other members who played in it in the last 7 days, the latest first"
    )


class HomeToday(BaseModel):
    duel: DividingDuel | None
    song: LovedSong | None
    day_song: SongOfTheDay | None
    group: ActiveGroup | None


class DayPlayed(BaseModel):
    day: date
    is_reached: bool
    is_forgiven: bool = Field(description="Missed, without ending the streak")


class DailyPublic(BaseModel):
    """The goal of the day and the days in a row, on the clock of the person."""

    day: date = Field(description="Today")
    goal: int = Field(description="How many duels, in any ranking")
    duels: int = Field(description="Played today")
    streak: int = Field(description="Days in a row when the goal was reached. Today is in it once it is, never missing")
    longest: int
    has_rest: bool = Field(description="The next missed day would not end the streak")
    week: list[DayPlayed] = Field(description="The last seven days, today last")
