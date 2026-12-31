from __future__ import annotations

from collections.abc import Mapping
from datetime import date
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, Field

from app.schemas.tracks import TrackPublic
from app.services.mix_service import MixKind
from app.services.move_service import Move

# The duels a device may have: the few it keeps ready, and those answered without the network.
MAX_WAITING = 10


def _ids(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in text.split("-"))


# The two tracks of a duel not answered yet, as "12-31", so that an address can carry it.
# Deezer gives ten digits to recent tracks.
Waiting = Annotated[str, Field(pattern=r"^\d{1,18}-\d{1,18}$"), AfterValidator(_ids)]
# With its ranking first, as "7-12-31".
WaitingInMix = Annotated[str, Field(pattern=r"^\d{1,9}-\d{1,18}-\d{1,18}$"), AfterValidator(_ids)]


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
    day: date | None = Field(
        None, description="When it was given, on the clock of the person"
    )
    waiting: list[Waiting] = Field(
        [], max_length=MAX_WAITING, description="The duels already on the device, oldest first: `next` comes after them"
    )


class PlacedTrack(BaseModel):
    track: TrackPublic
    rating_before: float
    elo_rating: float
    place_before: int
    place: int = Field(..., description="From 1, as in the ranking")
    matches_played: int


class RankingMove(BaseModel):
    """What the answer changed in the ranking, as `GET /playlists/{id}/tracks` or `GET /final` would now show it."""

    track_id: int = Field(..., description="The preferred track; without one, the one that gained the most")
    around: list[PlacedTrack] = Field(
        ..., description="That track, those around its new place and the other one of the duel, best first"
    )

    @classmethod
    def of(cls, move: Move | None, tracks: Mapping[int, Any] | None) -> RankingMove | None:
        if not move or not tracks:
            return None
        return cls(
            track_id=move.track_id,
            around=[
                PlacedTrack(
                    track=TrackPublic.model_validate(tracks[p.track_id]),
                    rating_before=p.rating_before,
                    elo_rating=p.rating,
                    place_before=p.place_before,
                    place=p.place,
                    matches_played=p.matches_played,
                )
                for p in move.around
            ],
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
    record_progress: float | None
    move: RankingMove | None = Field(..., description="Null for a skipped duel too")
    next: NextMatchupResponse | None = Field(
        ..., description="The next duel. Null when `GET /matchups/next` has to find it, or to wait for fresh previews"
    )
