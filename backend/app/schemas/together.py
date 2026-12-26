from pydantic import BaseModel, Field

from app.schemas.social import UserSummary
from app.schemas.tracks import PlaylistTrackPublic


class TogetherRanking(BaseModel):
    """One ranking of an album or a playlist, from all the duels of the current user and of their friends."""

    people: list[UserSummary] = Field(
        description="Whose duels count, the current user first if theirs do. Empty with fewer than two, like the tracks"
    )
    tracks: list[PlaylistTrackPublic]


class TogetherHistory(BaseModel):
    """How it moved, from the first of these duels to now. Neither when they were played, nor by whom."""

    duels: list[int] = Field(description="Duels played at each moment, from 0")
    ratings: dict[int, list[int]] = Field(description="By track id, the rating at each moment")

    model_config = {"from_attributes": True}
