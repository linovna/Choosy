from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.playlists import Kind, Visibility
from app.schemas.social import Relation, UserSummary
from app.schemas.tracks import TrackPublic


class ProfilePlaylist(BaseModel):
    playlist_id: int
    kind: Kind
    title: str
    artist: str | None = None
    picture_med: str | None = None
    picture_big: str | None = None
    visibility: Visibility
    nb_tracks: int
    nb_members: int
    nb_comparisons: int
    placement_progress: float
    podium: list[TrackPublic] = Field(default_factory=list, description="The first three tracks")

    model_config = {"from_attributes": True}


class Disagreement(BaseModel):
    track: TrackPublic
    my_rank: int = Field(description="Among the tracks both people ranked")
    their_rank: int


class AgreementPublic(BaseModel):
    """Between the current user and the owner of the profile, on the playlists and albums each ranked alone."""

    share: float = Field(description="Share of the pairs of tracks both put in the same order, 0 to 1; 0.5 is chance")
    nb_tracks: int
    both_love: list[TrackPublic]
    disagreements: list[Disagreement]


class HiddenProfile(BaseModel):
    """A private profile, for someone who is not a friend: the name, and what it takes to ask."""

    hidden: Literal[True] = True
    user: UserSummary
    relation: Relation


class ProfileResponse(BaseModel):
    hidden: Literal[False] = False
    user: UserSummary
    relation: Relation
    member_since: datetime
    nb_friends: int
    nb_comparisons: int = Field(description="Duels played, in all playlists")
    nb_playlists: int = Field(description="Own playlists with at least one duel, private ones included")
    mutual_friends: list[UserSummary]
    playlists: list[ProfilePlaylist] = Field(description="Those the current user may open")
    favourites: list[TrackPublic]
    agreement: AgreementPublic | None = None
