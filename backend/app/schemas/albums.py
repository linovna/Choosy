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
        description="How often someone taken at random prefers it to another track of the album, 0 to 1; "
        "null while too few people ranked it"
    )
    tie_group: int | None = Field(description="The same for tracks that the rankings do not separate yet. Null: alone")


class AlbumRanking(AlbumPublic):
    release_date: date | None = None
    people_needed: int = Field(description="How many people it takes to have common ratings")
    nb_favourites: int = Field(description="How many of the first tracks stand out together from all the others")
    one_in: int | None = Field(
        description="One album in how many has a first track this far ahead; null if ordinary, or if there are several"
    )
    tracks: list[AlbumTrackPublic] = Field(description="Best score first, then in the order of the album")
