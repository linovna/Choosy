from datetime import date

from pydantic import BaseModel, Field

from app.schemas.social import UserSummary
from app.schemas.tracks import PlaylistTrackPublic, TrackPublic


class AlbumPublic(BaseModel):
    album_id: int = Field(description="Its id on Deezer")
    title: str
    artist: str
    picture_med: str | None = None
    picture_big: str | None = None
    nb_people: int = Field(description="People whose ranking counts in the common ratings")
    nb_friends: int = Field(description="Friends of the current user who rank it, counted in the common ratings or not")


class AlbumTrackPublic(BaseModel):
    track: TrackPublic
    position: int = Field(description="Its place on the album, from 1")
    score: float | None = Field(
        description="How often someone taken at random prefers it to another track of the album, 0 to 1; "
        "null while too few people ranked it"
    )
    tie_group: int | None = Field(description="The same for tracks that the rankings do not separate yet. Null: alone")


class AlbumRanking(AlbumPublic):
    release_date: date | None = None
    people_needed: int = Field(description="How many people it takes to have common ratings")
    nb_favourites: int = Field(description="How many of the first tracks stand out together from all the others")
    tracks: list[AlbumTrackPublic] = Field(description="Best score first, then in the order of the album")


class TogetherRanking(BaseModel):
    """One ranking of an album from all the duels of the current user and of their friends."""

    people: list[UserSummary] = Field(
        description="Whose duels count, the current user first if theirs do. Empty with fewer than two, like the tracks"
    )
    tracks: list[PlaylistTrackPublic]


class TogetherHistory(BaseModel):
    """How it moved, from the first of these duels to now. Neither when they were played, nor by whom."""

    duels: list[int] = Field(description="Duels played at each moment, from 0")
    ratings: dict[int, list[int]] = Field(description="By track id, the rating at each moment")

    model_config = {"from_attributes": True}
