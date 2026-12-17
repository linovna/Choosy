from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.albums import AlbumPublic
from app.schemas.social import UserSummary


class Reason(BaseModel):
    """Why an album is suggested: friends rank it, it is by an artist they rank, or it goes with another album."""

    kind: Literal["friends", "artist", "taste"]
    title: str | None = Field(default=None, description="For 'taste': their album that the same people rank")
    friends: list[UserSummary] = Field(default_factory=list, description="For 'friends': a few of them")
    nb_friends: int = 0


class StartSuggestion(BaseModel):
    playlist_id: int
    reason: Reason | None


class AlbumSuggestion(AlbumPublic):
    reason: Reason | None = Field(description="Null when it is only popular here")


class SuggestionsResponse(BaseModel):
    to_start: list[StartSuggestion] = Field(description="Their albums without any duel, the most promising first")
    albums: list[AlbumSuggestion] = Field(description="Albums they do not have, ranked here")


class ArtistSuggestion(BaseModel):
    artist: str
    albums: list[AlbumPublic]
