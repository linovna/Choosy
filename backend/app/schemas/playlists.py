from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.schemas.social import UserSummary
from app.schemas.text import MaybeSameTitle

Kind = Literal["playlist", "album"]
LinkKind = Literal["playlist", "album", "profile"]
Role = Literal["owner", "viewer"]


def _deezer_image(url: str) -> str:
    """Only from the servers of Deezer: another one would learn the address of everyone who sees the cover."""
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.netloc.endswith(".dzcdn.net") or set(parts.netloc) & set("@:\\"):
        raise ValueError("Choose an image of Deezer")
    return url


DeezerImage = Annotated[str, Field(max_length=500), AfterValidator(_deezer_image)]


class PlaylistPublic(BaseModel):
    playlist_id: int
    kind: Kind
    deezer_id: int = Field(description="Id on Deezer of the album or of the playlist, according to the kind")
    title: str
    artist: str | None = Field(default=None, description="Of an album only")
    creator: str | None = Field(default=None, description="Who made it on Deezer; of a playlist only")
    release_date: date | None = Field(default=None, description="Of an album only")
    description: str | None = None
    nb_tracks: int
    duration_sec: int
    picture_med: str | None = None
    picture_big: str | None = None
    own_picture_big: str | None = Field(
        default=None, description="Its cover on Deezer, even when the owner chose another"
    )
    owner: UserSummary
    role: Role = Field(default="owner", description="What the current user is in this playlist; a viewer only looks")
    is_hidden: bool = Field(description="Left out of the profile of its owner")
    is_archived: bool = Field(default=False, description="No longer suggested, in the mix or in the final")
    record_skin: str | None = Field(default=None, description="Of its record, for all; null: the one its owner wears")
    mixed_skin: str | None = Field(default=None, description="Of its record, when its owner wears `mixed`: one of each")
    synced_at: datetime = Field(description="Last time the tracks were taken from Deezer")
    nb_people: int = Field(description="People whose ranking of this music counts for everyone")
    nb_comparisons: int = 0
    placement_progress: float = Field(default=0, description="Share of the placement matches played, 0 to 1")
    nb_rounds: int = Field(default=0, description="Duels played by the track that played least; they give the record")
    record_progress: float = Field(default=0, description="From the last record to the next one, 0 to 1")
    last_duel_at: datetime | None = Field(default=None, description="Null without any duel")

    model_config = {"from_attributes": True}


class PlaylistHistory(BaseModel):
    """The ratings at a few moments, evenly spaced in duels. Empty without any duel."""

    duels: list[int] = Field(description="Duels played at each moment, from 0")
    dates: list[datetime]
    ratings: dict[int, list[int | None]] = Field(
        description="By track id, the rating at each moment; null before its first duel"
    )

    model_config = {"from_attributes": True}


class SongFound(BaseModel):
    playlist_id: int
    title: str
    artist: str
    place: int | None = Field(description="In the ranking; null before its first duel")


class PlaylistUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: MaybeSameTitle | None = None
    cover_url: DeezerImage | None = Field(
        default=None, description="An image of Deezer; null goes back to the cover the playlist has there"
    )
    is_hidden: bool | None = None
    is_archived: bool | None = None
    record_skin: str | None = Field(
        default=None, description="A skin of records the owner earned; null goes back to the one they wear"
    )


class DeezerLinkRequest(BaseModel):
    link: str = Field(description="As shared by Deezer, with or without text around", min_length=1, max_length=500)


class DeezerLinkPublic(BaseModel):
    kind: LinkKind
    deezer_id: int


class ImportPlaylistRequest(BaseModel):
    link: str = Field(
        ...,
        description="Deezer link of an album or a playlist",
        min_length=1,
        max_length=500,
    )
    overwrite: bool = Field(default=False, description="Import again and erase the ranking")
    is_hidden: bool | None = Field(
        default=None,
        description="Only its owner sees the ranking. By default, that of the favourite tracks of someone is hidden",
    )


class ImportIssuePublic(BaseModel):
    title: str
    artist: str
    reason: str


class SyncedTrackPublic(BaseModel):
    track_id: int
    title: str
    artist: str
    cover_url: str | None = None

    model_config = {"from_attributes": True}


class SyncPlaylistResponse(BaseModel):
    playlist: PlaylistPublic
    added: list[SyncedTrackPublic] = Field(description="New tracks, not ranked yet")
    returned: list[SyncedTrackPublic] = Field(description="Tracks back in the playlist, with their former rating")
    gone: list[SyncedTrackPublic] = Field(description="Tracks that left the playlist; their rating is kept")


class ImportPlaylistResponse(BaseModel):
    status: Literal["imported", "exists"] = Field(
        description="'exists': already imported and `overwrite` was false, so nothing changed"
    )
    playlist: PlaylistPublic
    skipped: list[ImportIssuePublic] = Field(default_factory=list, description="Tracks that were not imported")
    without_preview: list[ImportIssuePublic] = Field(
        default_factory=list, description="Tracks imported without an audio preview"
    )
