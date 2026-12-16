from pydantic import BaseModel, Field


class TrackPublic(BaseModel):
    track_id: int
    title: str
    artist: str
    album: str
    duration_sec: int
    preview_url: str | None = None
    cover_url: str | None = None

    model_config = {"from_attributes": True}


class PlaylistTrackPublic(BaseModel):
    track: TrackPublic
    position: int = Field(description="Place in the album or the playlist on Deezer; a removed track leaves a hole")
    elo_rating: float
    matches_played: int
    wins: int
    losses: int
    draws: int


class TrackPreview(BaseModel):
    preview_url: str
