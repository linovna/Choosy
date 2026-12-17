from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.playlists import Kind
from app.schemas.profiles import CompatibilityPublic, PodiumTrack
from app.schemas.social import Relation, UserSummary


class InviteRequest(BaseModel):
    befriends: bool = Field(description="Offer one's friendship to whoever opens the link")


class InviteLink(BaseModel):
    token: str


class InvitePublic(BaseModel):
    """What anyone with the link sees, without an account. Nothing of the ranking: comparing is the reward."""

    sender: UserSummary
    befriends: bool
    kind: Kind
    title: str
    artist: str | None = None
    picture_med: str | None = None
    picture_big: str | None = None
    nb_tracks: int


class InviteStarted(BaseModel):
    playlist_id: int = Field(description="The ranking of the person invited, new or not")
    access_token: str | None = Field(default=None, description="Of the guest account, for someone signed out")


class InviteComparison(BaseModel):
    is_sender: bool
    relation: Relation
    playlist_id: int | None = Field(description="The current user's ranking of the same music, if there is one")
    waiting_for: Literal["me", "sender"] | None = Field(description="Who has to play more duels before comparing")
    compatibility: CompatibilityPublic | None = None
    my_top: list[PodiumTrack] = Field(default_factory=list)
    their_top: list[PodiumTrack] = Field(default_factory=list)
