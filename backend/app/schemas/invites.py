from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.playlists import Kind
from app.schemas.profiles import CompatibilityPublic, PodiumTrack
from app.schemas.social import Relation, UserSummary
from app.schemas.text import Username


class InviteRequest(BaseModel):
    befriends: bool = Field(description="Offer one's friendship to whoever opens the link")


class InviteLink(BaseModel):
    token: str
    answers: list[UserSummary] = Field(description="Who answered the current user about this ranking, latest first")


class InviteName(BaseModel):
    name: Username


class InviteNews(BaseModel):
    """Answers that the sender has not seen yet, to one ranking."""

    token: str
    playlist_id: int = Field(description="The ranking they answered")
    kind: Kind
    title: str
    picture_med: str | None = None
    people: list[UserSummary] = Field(description="Latest first")


class AskRequest(BaseModel):
    user_id: int = Field(gt=0, description="A friend")


class AskReceived(BaseModel):
    """A friend asks to rank an album or a playlist. The token is that of their link, which answers."""

    token: str
    sender: UserSummary
    kind: Kind
    deezer_id: int = Field(description="Of the album or of the playlist")
    title: str
    artist: str | None = None
    picture_med: str | None = None
    playlist_id: int | None = Field(description="The current user's ranking of this music, if there is one")
    is_ready: bool = Field(description="They have played enough duels on it: only their agreement is missing")


class AskSent(BaseModel):
    user_id: int = Field(description="The friend")
    playlist_id: int


class InviteAsks(BaseModel):
    received: list[AskReceived] = Field(description="Not answered nor put away, latest first")
    sent: list[AskSent] = Field(description="Not taken back. One that was put away is still there: nobody is told")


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


class LinkPerson(UserSummary):
    is_guest: bool = Field(default=False, description="Without a profile to open")


class InviteStarted(BaseModel):
    playlist_id: int = Field(description="The ranking of the person invited, new or not")
    access_token: str | None = Field(default=None, description="Of the guest account, for someone signed out")


class InviteComparison(BaseModel):
    is_sender: bool
    has_joined: bool = Field(description="Agreed to be compared: before that, nothing is told to anyone")
    needs_name: bool = Field(default=False, description="A guest says who they are before seeing the result")
    person: LinkPerson = Field(description="Whom the current user is compared with")
    relation: Relation
    playlist_id: int | None = Field(description="The current user's ranking of the same music, if there is one")
    waiting_for: Literal["me", "sender"] | None = Field(description="Who has to play more duels before comparing")
    compatibility: CompatibilityPublic | None = None
    is_brief: bool = Field(
        default=False,
        description="A guest has both tops and one disagreement: the rest needs an account",
    )
    nb_people: int = Field(
        default=0, description="Who ranked it by the links of the sender, them included; thirty at most"
    )
    my_top: list[PodiumTrack] = Field(default_factory=list)
    their_top: list[PodiumTrack] = Field(default_factory=list)


class GroupPerson(LinkPerson):
    is_sender: bool
    compatibility: float = Field(description="With the current user, 0 to 1")


class GroupPair(BaseModel):
    people: list[UserSummary]
    compatibility: float


class InviteGroup(BaseModel):
    """Everyone who answered, seen from one of them."""

    token: str = Field(description="The link to pass on, for more people to join: without the friendship of the sender")
    people: list[GroupPerson] = Field(description="The others, the closest to the current user first")
    closest: GroupPair | None = Field(default=None, description="From three people")
    favourite: PodiumTrack | None = Field(default=None, description="What the group loves most, from three people")
    divides: PodiumTrack | None = Field(default=None, description="What it agrees on the least, from three people")
