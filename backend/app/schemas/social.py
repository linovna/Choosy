from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Relation = Literal["self", "friends", "received", "sent", "none"]


class UserSummary(BaseModel):
    """What other people see of an account: never its email address."""

    user_id: int
    code: str = Field(description="What the address of their profile ends with")
    username: str = Field(description="Others may have the same")
    avatar_url: str | None = Field(default=None, description="Their photo")
    avatar_design: str | None = Field(default=None, description="What draws their avatar when there is no photo")
    record_skin: str | None = Field(default=None, description="What their records look like")

    model_config = {"from_attributes": True}


class FriendsResponse(BaseModel):
    friends: list[UserSummary]
    received: list[UserSummary] = Field(description="People waiting for the current user's answer")
    sent: list[UserSummary] = Field(description="People who have not answered the current user yet")


class SuggestedFriend(UserSummary):
    nb_mutual_friends: int


class SimilarPerson(UserSummary):
    compatibility: float | None = Field(
        description="The score shown on their profile, 0 to 1. Null for a close taste without enough music in common"
    )


class FriendTaste(BaseModel):
    """What one's friends are sorted by, apart from their name."""

    user_id: int
    compatibility: float | None = Field(
        description="The score shown on their profile, 0 to 1. Null without enough music in common"
    )
    friends_since: datetime


class FriendRequest(BaseModel):
    code: str


class AddMemberRequest(BaseModel):
    user_id: int = Field(..., gt=0)


class PlaylistMemberPublic(UserSummary):
    is_owner: bool
    nb_comparisons: int = Field(description="Duels this person played in the playlist")


class FriendActivity(BaseModel):
    """An album or a playlist that friends ranked lately."""

    kind: Literal["album", "playlist"]
    deezer_id: int
    title: str
    artist: str | None
    picture_med: str | None
    picture_big: str | None
    playlist_id: int = Field(description="The ranking of the first of them, which the current user may open")
    friends: list[UserSummary] = Field(description="A few of them, the latest first")
    nb_friends: int
    compatibility: float | None = Field(
        None, description="With the first of them, on this music alone. Only among the music of the current user"
    )


class FriendRanking(UserSummary):
    """A friend who ranks the same album or playlist, on their side."""

    playlist_id: int = Field(description="Their ranking, which the current user may open")
    nb_comparisons: int
    placement_progress: float
    compatibility: float | None = Field(
        default=None,
        description="On this music alone, 0 to 1; null when either of the two ranked too little of it",
    )
