from datetime import date

from pydantic import BaseModel, Field

from app.schemas.tracks import TrackPublic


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
    score: float | None = Field(
        description="Share of the other tracks it is preferred to, 0 to 1, on average over the people; "
        "null while too few people ranked it"
    )


class AlbumRanking(AlbumPublic):
    release_date: date | None = None
    people_needed: int = Field(description="How many people it takes to have common ratings")
    tracks: list[AlbumTrackPublic] = Field(description="Best score first, then in the order of the album")
