from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field

from app.schemas.tracks import TrackPublic
from app.services.mix_service import MixKind

# The duels a device may have: the few it keeps ready, and those answered without the network.
MAX_WAITING = 10


def _ids(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in text.split("-"))


# The two tracks of a duel not answered yet, as "12-31", so that an address can carry it.
Waiting = Annotated[str, Field(pattern=r"^\d{1,9}-\d{1,9}$"), AfterValidator(_ids)]
# With its ranking first, as "7-12-31".
WaitingInMix = Annotated[str, Field(pattern=r"^\d{1,9}-\d{1,9}-\d{1,9}$"), AfterValidator(_ids)]


class TrackInMatchup(BaseModel):
    track: TrackPublic
    elo_rating: float
    matches_played: int


class NextMatchupResponse(BaseModel):
    playlist_id: int
    track_a: TrackInMatchup
    track_b: TrackInMatchup
    dose_done: bool = Field(..., description="Enough of this playlist for now: suggest another one before this duel")


class NextMixMatchupResponse(NextMatchupResponse):
    kinds: list[MixKind] = Field(..., description="The mixes this person has enough music for")


# "A" is the left track, "+" means much better, "D" that the listener cannot choose, "S" that the duel is skipped.
Result = Literal["A+", "A", "D", "B", "B+", "S"]


class SubmitMatchupResultRequest(BaseModel):
    playlist_id: int = Field(..., gt=0)
    track_a_id: int = Field(..., gt=0)
    track_b_id: int = Field(..., gt=0)
    result: Result
    first_heard: Literal["A", "B"] | None = Field(None, description="The side whose preview played first")
    replaces: int | None = Field(
        None, gt=0, description="The duel just answered, for the same pair: this answer takes its place"
    )
    key: str | None = Field(
        None, min_length=8, max_length=64, description="Made by the device for this answer: sent twice, it counts once"
    )
    waiting: list[Waiting] = Field(
        [], max_length=MAX_WAITING, description="The duels already on the device, oldest first: `next` comes after them"
    )


class SubmitMatchupResultResponse(BaseModel):
    comparison_id: int
    playlist_id: int
    track_a_id: int
    track_b_id: int
    result: Result
    rating_a_before: float
    rating_b_before: float
    rating_a_after: float
    rating_b_after: float
    # What follows may be null, even though the answer is saved: the client then asks for it.
    nb_comparisons: int | None = Field(..., description="Duels of the playlist, this one included")
    placement_progress: float | None
    nb_rounds: int | None
    next: NextMatchupResponse | None = Field(
        ..., description="The next duel. Null when `GET /matchups/next` has to find it, or to wait for fresh previews"
    )
