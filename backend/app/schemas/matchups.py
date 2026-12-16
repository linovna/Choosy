from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.tracks import TrackPublic


class TrackInMatchup(BaseModel):
    track: TrackPublic
    elo_rating: float
    matches_played: int
    cover_image_url: str | None = None


class NextMatchupResponse(BaseModel):
    playlist_id: int
    track_a: TrackInMatchup
    track_b: TrackInMatchup
    dose_done: bool = Field(..., description="Enough of this playlist for now: suggest another one before this duel")


class SubmitMatchupResultRequest(BaseModel):
    playlist_id: int = Field(..., gt=0)
    track_a_id: int = Field(..., gt=0)
    track_b_id: int = Field(..., gt=0)
    result: Literal["A", "B", "D"] = Field(..., description="'A' (A wins), 'B' (B wins), or 'D' (draw)")


class SubmitMatchupResultResponse(BaseModel):
    comparison_id: int
    playlist_id: int
    track_a_id: int
    track_b_id: int
    result: Literal["A", "B", "D"]
    rating_a_before: float
    rating_b_before: float
    rating_a_after: float
    rating_b_after: float
    # What follows may be null, even though the answer is saved: the client then asks for it.
    nb_comparisons: int | None = Field(..., description="Duels of the playlist, this one included")
    placement_progress: float | None
    next: NextMatchupResponse | None = Field(
        ..., description="The next duel. Null when `GET /matchups/next` has to find it, or to wait for fresh previews"
    )
