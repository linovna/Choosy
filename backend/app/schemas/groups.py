from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field

from app.schemas.playlists import Kind
from app.schemas.social import UserSummary
from app.schemas.text import clean_group_name
from app.schemas.tracks import PlaylistTrackPublic

GroupName = Annotated[str, AfterValidator(clean_group_name)]


class GroupRequest(BaseModel):
    name: GroupName
    is_open: bool = Field(default=True, description="Anyone finds it and joins; otherwise the link is needed")
    playlist_id: int | None = Field(
        default=None, gt=0, description="A ranking of the current user: the group is then about this music only"
    )


class GroupUpdate(BaseModel):
    name: GroupName | None = None
    is_open: bool | None = None


class GroupMusic(BaseModel):
    kind: Kind
    deezer_id: int
    title: str
    artist: str | None = None
    picture_med: str | None = None
    picture_big: str | None = None


class GroupCard(BaseModel):
    code: str = Field(description="The end of its address, which is also the link that invites")
    name: str
    is_open: bool
    music: GroupMusic | None = Field(description="What it is about, when it is about one music only")
    people: list[UserSummary] = Field(description="A few of the members that the reader may see")
    nb_people: int


class GroupPreview(GroupCard):
    """What the link shows, even signed out."""

    is_full: bool


class Member(UserSummary):
    is_manager: bool
    is_guest: bool = Field(description='Without a profile, called "Guest"')


class GroupRanked(GroupMusic):
    nb_people: int = Field(description="The members whose duels count on it")


class GroupPage(GroupCard):
    role: Literal["manager", "member"] | None = Field(description="None for someone who only looks")
    is_full: bool
    members: list[Member] = Field(
        description="The oldest first. To someone who only looks, without those who have a closed profile"
    )
    rankings: list[GroupRanked] = Field(description="What at least two of them rank, the most shared first")


class GroupJoined(BaseModel):
    playlist_id: int | None = Field(description="The ranking to go on with, in a group about one music")
    access_token: str | None = Field(default=None, description="Of the guest account, for someone signed out")


class Voice(UserSummary):
    is_guest: bool = Field(description='Without a profile, called "Guest"')


class GroupRanking(BaseModel):
    """One ranking from all the duels of the members on this music: the same for whoever looks."""

    people: list[Voice] = Field(description="Whose duels count, among those that the reader may see")
    nb_people: int = Field(description="All those whose duels count; none with fewer than two, like the tracks")
    tracks: list[PlaylistTrackPublic]
