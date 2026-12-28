from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, Field, model_validator

from app.schemas.playlists import Kind
from app.schemas.social import UserSummary
from app.schemas.text import clean_group_name
from app.schemas.tracks import PlaylistTrackPublic, TrackPublic

# At once: as many as a group holds.
MOST_INVITED = 50

GroupName = Annotated[str, AfterValidator(clean_group_name)]


class GroupRequest(BaseModel):
    name: GroupName
    is_open: bool = Field(default=True, description="Anyone finds it and joins; otherwise the link is needed")
    playlist_id: int | None = Field(
        default=None, gt=0, description="A ranking of the current user: its music is the first one proposed"
    )
    invite: list[Annotated[int, Field(gt=0)]] = Field(
        default_factory=list, max_length=MOST_INVITED, description="Friends of the current user, by `user_id`"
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
    people: list[UserSummary] = Field(description="A few of the members that the reader may see")
    nb_people: int


class GroupMine(GroupCard):
    """One of those of the reader, with what goes on there."""

    covers: list[str] = Field(description="Of a few of the most shared rankings")
    to_rank: list[GroupMusic] = Field(description="What was proposed, and that the reader did not rank, latest first")


class GroupPreview(GroupCard):
    """What the link shows, even signed out."""

    music: GroupMusic | None = Field(description="The latest one proposed: what a guest starts with")
    is_full: bool


class Member(UserSummary):
    is_manager: bool
    is_guest: bool = Field(description='Without a profile, called "Guest"')


class Waiting(UserSummary):
    """Someone invited who is not in the group."""

    is_declined: bool


class GroupRanked(GroupMusic):
    nb_people: int = Field(description="The members whose duels count on it")
    is_ranked: bool = Field(description="The reader is one of them")


class GroupPodium(BaseModel):
    """The first songs of one of the rankings of a group."""

    kind: Kind
    deezer_id: int
    tracks: list[TrackPublic] = Field(description="Three at most, the best first")
    people: list[UserSummary] = Field(description="A few of those whose duels count, that the reader may see")


class GroupProposed(GroupMusic):
    """To rank together. It leaves once the reader ranked it, and enough of the others for it to be in `rankings`."""

    by: UserSummary | None = Field(description="Who proposed it, if the reader may know")
    nb_people: int = Field(description="The members who ranked it enough to count")
    is_ranked: bool = Field(description="The reader is one of them")
    can_remove: bool = Field(description="Their own, or any for a manager")


class GroupPage(GroupCard):
    role: Literal["manager", "member"] | None = Field(description="None for someone who only looks")
    is_full: bool
    members: list[Member] = Field(
        description="The oldest first. To someone who only looks, without those who have a closed profile"
    )
    proposed: list[GroupProposed] = Field(description="The latest first. Only for the members")
    waiting: list[Waiting] = Field(description="Those whom the reader invited; for a manager, whom anyone did")
    rankings: list[GroupRanked] = Field(description="What at least two of them rank, the most shared first")


class GroupInvited(BaseModel):
    """A group that waits for the answer of the current user."""

    sender: UserSummary
    group: GroupCard


class InviteRequest(BaseModel):
    user_ids: list[Annotated[int, Field(gt=0)]] = Field(min_length=1, max_length=MOST_INVITED)


class ProposeRequest(BaseModel):
    """One of the two."""

    playlist_id: int | None = Field(default=None, gt=0, description="A ranking of the current user")
    album_id: int | None = Field(
        default=None, gt=0, lt=2**63, description="Any album of Deezer, that they may not rank yet"
    )

    @model_validator(mode="after")
    def _one(self) -> Self:
        if (self.playlist_id is None) == (self.album_id is None):
            raise ValueError("Propose one album or one playlist")
        return self


class GuestJoined(BaseModel):
    playlist_id: int | None = Field(description="The ranking of the latest music proposed, to start with")
    access_token: str = Field(description="Of the guest account")


class Voice(UserSummary):
    is_guest: bool = Field(description='Without a profile, called "Guest"')


class GroupRanking(BaseModel):
    """One ranking from all the duels of the members on this music: the same for whoever looks."""

    people: list[Voice] = Field(description="Whose duels count, among those that the reader may see")
    nb_people: int = Field(description="All those whose duels count; none with fewer than two, like the tracks")
    tracks: list[PlaylistTrackPublic]
