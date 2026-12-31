from datetime import date

from pydantic import BaseModel, Field

from app.schemas.matchups import MAX_WAITING, RankingMove, Result, TrackInMatchup, Waiting
from app.schemas.tracks import TrackPublic


class FinalistPublic(BaseModel):
    track: TrackPublic
    playlist_id: int = Field(description="The ranking where it stands out")
    playlist_title: str
    is_settled: bool = Field(description="It has played enough duels of the final")


class FinalPublic(BaseModel):
    """The final of the current user, where the best tracks of all their rankings meet."""

    rankings_needed: int = Field(description="How many more rankings it takes to open it; 0 once it is open")
    is_decided: bool = Field(description="It was played to its end once: the favourites of the profile come from it")
    is_over: bool = Field(description="Nobody is left to place. Newcomers open it again")
    progress: float = Field(description="Share of its duels played, 0 to 1")
    finalists: list[FinalistPublic] = Field(description="Best first, once they have played")


class ClearestFavouritePublic(BaseModel):
    """The first track that stands out most of all the rankings of the current user."""

    track: TrackPublic
    playlist_id: int
    playlist_title: str
    ratings: list[float] = Field(description="Of all the tracks of its ranking, this one first")


class FinalMatchup(BaseModel):
    track_a: TrackInMatchup
    track_b: TrackInMatchup
    is_over: bool = Field(description="This duel only makes the result more precise")


class SubmitFinalResultRequest(BaseModel):
    track_a_id: int = Field(..., gt=0)
    track_b_id: int = Field(..., gt=0)
    result: Result
    replaces: int | None = Field(
        None, gt=0, description="The duel just answered, for the same pair: this answer takes its place"
    )
    key: str | None = Field(
        None, min_length=8, max_length=64, description="Made by the device for this answer: sent twice, it counts once"
    )
    day: date | None = Field(
        None, description="When it was given, on the clock of the person"
    )
    waiting: list[Waiting] = Field(
        [], max_length=MAX_WAITING, description="The duels already on the device, oldest first: `next` comes after them"
    )


class SubmitFinalResultResponse(BaseModel):
    comparison_id: int
    result: Result
    rating_a_before: float
    rating_b_before: float
    rating_a_after: float
    rating_b_after: float
    progress: float
    move: RankingMove | None = Field(description="Null for a skipped duel")
    next: FinalMatchup | None = Field(description="Null when `GET /final/next` has to wait for fresh previews")
