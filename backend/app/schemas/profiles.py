from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.playlists import Kind
from app.schemas.social import Relation, UserSummary
from app.schemas.tracks import TrackPublic


class PodiumTrack(BaseModel):
    track_id: int
    title: str
    cover_url: str | None = None

    model_config = {"from_attributes": True}


class ProfilePlaylist(BaseModel):
    playlist_id: int
    kind: Kind
    title: str
    artist: str | None = None
    creator: str | None = None
    picture_med: str | None = None
    picture_big: str | None = None
    is_hidden: bool
    created_at: datetime
    nb_tracks: int
    nb_members: int
    nb_comparisons: int
    placement_progress: float
    nb_rounds: int
    podium: list[PodiumTrack] = Field(
        default_factory=list,
        description="First three tracks, once reliable. None for an album, whose tracks all have the same cover",
    )

    model_config = {"from_attributes": True}


class Records(BaseModel):
    """Rankings that earned each record, every one counted once, for its best."""

    diamond: int = 0
    platinum: int = 0
    gold: int = 0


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
    """A profile the current user may not see: the name, and what it takes to ask."""

    hidden: Literal[True] = True
    user: UserSummary
    relation: Relation


class ProfileResponse(BaseModel):
    hidden: Literal[False] = False
    user: UserSummary
    relation: Relation
    member_since: datetime
    nb_friends: int
    nb_comparisons: int = Field(description="Duels played, hidden playlists and albums included")
    nb_albums: int = Field(description="Those the current user may see here")
    nb_playlists: int
    records: Records = Field(description="Of the playlists and albums the current user may see here")
    mutual_friends: list[UserSummary]
    albums: list[ProfilePlaylist] = Field(description="The most ranked ones; the others are in /profiles/playlists")
    playlists: list[ProfilePlaylist]
    favourites: list[TrackPublic] = Field(description="Best first, from what the profile shows to everyone")
    favourites_are_chosen: bool = Field(description="By the final of this person; otherwise guessed from the rankings")
    agreement: AgreementPublic | None = None
