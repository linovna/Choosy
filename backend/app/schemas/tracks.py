from datetime import date

from pydantic import BaseModel, Field


class TrackPublic(BaseModel):
    track_id: int
    title: str
    artist: str
    album: str
    duration_sec: int
    preview_url: str | None = None
    cover_url: str | None = None
    release_date: date | None = Field(default=None, description="Null too when Deezer was not asked yet")

    model_config = {"from_attributes": True}


class PlaylistTrackPublic(BaseModel):
    track: TrackPublic
    position: int = Field(description="Place in the album or the playlist on Deezer; a removed track leaves a hole")
    elo_rating: float
    doubt: float = Field(
        description="Estimated standard deviation of the rating. What it is worth: docs/ranking/doubt.md"
    )
    tie_group: int | None = Field(description="The same for tracks that the duels do not separate yet. Null: alone")
    one_in: int | None = Field(description="For a first track far ahead: how many playlists for one such favourite")
    matches_played: int
    wins: int
    losses: int
    draws: int


class TrackPreview(BaseModel):
    preview_url: str


class TrackRelease(BaseModel):
    release_date: date | None = Field(description="Null: Deezer does not know")
