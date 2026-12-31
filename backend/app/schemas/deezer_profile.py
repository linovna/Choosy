from pydantic import BaseModel, Field

from app.schemas.playlists import Kind


class DeezerProfileChoice(BaseModel):
    deezer_id: int = Field(gt=0, lt=2**63)


class DeezerListPublic(BaseModel):
    """An album or a playlist that can be imported."""

    kind: Kind
    deezer_id: int
    title: str
    author: str | None = Field(default=None, description="Artist of an album, creator of a playlist")
    nb_tracks: int
    picture_med: str | None = None
    picture_big: str | None = None
    is_followed: bool = Field(default=False, description="A playlist made by someone else")
    is_loved: bool = Field(default=False, description="The favourite tracks of someone: hidden unless they choose")


class DeezerProfilePublic(BaseModel):
    deezer_id: int
    name: str
    albums: list[DeezerListPublic] = Field(description="Favourite albums, the latest added first")
    playlists: list[DeezerListPublic] = Field(
        description="Public playlists: the songs they love, their own, then the others"
    )
