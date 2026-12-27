from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.groups import GroupCard
from app.schemas.playlists import Kind
from app.schemas.social import Records, Relation, UserSummary
from app.schemas.tracks import TrackPublic
from app.schemas.users import Socials


class PodiumTrack(BaseModel):
    track_id: int
    title: str
    cover_url: str | None = None

    model_config = {"from_attributes": True}


class ProfilePlaylist(BaseModel):
    playlist_id: int
    kind: Kind
    deezer_id: int
    title: str
    artist: str | None = None
    creator: str | None = None
    picture_med: str | None = None
    picture_big: str | None = None
    is_hidden: bool
    record_skin: str | None = Field(default=None, description="Of its record; null: the one its owner wears")
    mixed_skin: str | None = Field(default=None, description="Of its record, when its owner wears `mixed`: one of each")
    created_at: datetime
    nb_tracks: int
    nb_comparisons: int
    placement_progress: float
    nb_rounds: int
    record_progress: float
    podium: list[PodiumTrack] = Field(
        default_factory=list,
        description="First three tracks, once reliable. None for an album, whose tracks all have the same cover",
    )

    model_config = {"from_attributes": True}


class ComparedTrack(BaseModel):
    """What the current user and the owner of the profile think of a track that both ranked."""

    track: TrackPublic
    my_love: float = Field(description="Distance from the mean of the ranking, in standard deviations: 0 is ordinary")
    their_love: float
    my_place: int = Field(description="Among the tracks of this ranking that both people ranked")
    their_place: int
    nb_compared: int = Field(description="How many these are")


class CompatibilityPublic(BaseModel):
    """Between the current user and the owner of the profile, on the playlists and albums each ranked alone."""

    score: float = Field(description="Chance that both prefer the same of two tracks, 0 to 1; 0.5 without any link")
    is_sure: bool = Field(description="False while there is too little in common: the score can still move a lot")
    nb_tracks: int
    both_love: list[ComparedTrack] = Field(description="The surest first, like the other lists")
    disagreements: list[ComparedTrack]


class ComparedRanking(BaseModel):
    """An album or a playlist that both ranked, and their compatibility on it."""

    kind: Kind
    title: str
    artist: str | None = None
    picture_med: str | None = None
    my_playlist_id: int
    their_playlist_id: int
    score: float
    nb_compared: int
    my_first: TrackPublic
    their_first: TrackPublic


class ComparisonResponse(BaseModel):
    """Everything that brings two people together, or sets them apart. Lists of tracks hold their ids."""

    score: float
    is_sure: bool
    tracks: list[ComparedTrack] = Field(description="All those in common, each once")
    both_love: list[int]
    only_i_love: list[int]
    only_they_love: list[int]
    neither_loves: list[int]
    disagreements: list[int] = Field(description="The two lists of what only one loves, the furthest apart first")
    rankings: list[ComparedRanking] = Field(description="The closest tastes first")


class HiddenProfile(BaseModel):
    """A profile the current user may not see: the name, and what it takes to ask."""

    hidden: Literal[True] = True
    user: UserSummary
    relation: Relation


class ProfileResponse(BaseModel):
    hidden: Literal[False] = False
    user: UserSummary
    relation: Relation
    socials: Socials
    member_since: datetime
    nb_friends: int
    nb_comparisons: int = Field(description="Duels played, hidden playlists and albums included")
    nb_albums: int = Field(description="Those the current user may see here")
    nb_playlists: int
    records: Records = Field(description="Of the playlists and albums the current user may see here")
    skins: list[str] = Field(description="The skins they earned, oldest first, without those everybody has")
    mutual_friends: list[UserSummary]
    albums: list[ProfilePlaylist] = Field(description="The most ranked ones; the others are in /profiles/playlists")
    playlists: list[ProfilePlaylist]
    favourites: list[TrackPublic] = Field(description="Best first, from what the profile shows to everyone")
    favourites_are_chosen: bool = Field(description="By the final of this person; otherwise guessed from the rankings")
    groups: list[GroupCard] = Field(description="Those they are in, without the ones that only a link opens")
    compatibility: CompatibilityPublic | None = Field(
        default=None, description="Null on one's own profile, and without enough in common"
    )
