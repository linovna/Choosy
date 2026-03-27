from pydantic import BaseModel, Field


class PlaylistPublic(BaseModel):
    playlist_id: int
    deezer_playlist_id: int
    title: str
    description: str | None = None
    nb_tracks: int
    duration_sec: int
    picture_med: str | None = None
    picture_big: str | None = None

    model_config = {"from_attributes": True}


class PlaylistUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    picture_med: str | None = None
    picture_big: str | None = None


class ImportPlaylistRequest(BaseModel):
    playlist_url_or_id: str = Field(
        ...,
        description="Deezer playlist URL or playlist id",
        min_length=1,
        max_length=500,
    )
    overwrite: bool = False


class ImportPlaylistResponse(BaseModel):
    status: str = Field(..., description="'imported' or 'exists'")
    playlist: PlaylistPublic

