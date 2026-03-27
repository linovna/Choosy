from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.matchups import (
    NextMatchupResponse,
    SubmitMatchupResultRequest,
    SubmitMatchupResultResponse,
    TrackInMatchup,
)
from app.schemas.tracks import TrackPublic
from app.services.deezer_service import DeezerService
from app.services.matchup_service import MatchupService

router = APIRouter()


@router.get("/next", response_model=NextMatchupResponse)
def next_matchup(
    playlist_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> NextMatchupResponse:
    pt_a, pt_b, cover_a, cover_b = MatchupService().get_next_matchup(
        db, user_id=current_user.user_id, playlist_id=playlist_id, deezer=DeezerService()
    )
    return NextMatchupResponse(
        playlist_id=playlist_id,
        track_a=TrackInMatchup(
            track=TrackPublic.model_validate(pt_a.track),
            elo_rating=pt_a.elo_rating,
            matches_played=pt_a.matches_played,
            cover_image_url=cover_a,
        ),
        track_b=TrackInMatchup(
            track=TrackPublic.model_validate(pt_b.track),
            elo_rating=pt_b.elo_rating,
            matches_played=pt_b.matches_played,
            cover_image_url=cover_b,
        ),
    )


@router.post("/result", response_model=SubmitMatchupResultResponse)
def submit_matchup_result(
    payload: SubmitMatchupResultRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> SubmitMatchupResultResponse:
    comparison = MatchupService().submit_result(
        db,
        user_id=current_user.user_id,
        playlist_id=payload.playlist_id,
        track_a_id=payload.track_a_id,
        track_b_id=payload.track_b_id,
        result=payload.result,
    )
    return SubmitMatchupResultResponse(
        comparison_id=comparison.comparison_id,
        playlist_id=comparison.playlist_id,
        track_a_id=comparison.track_a_id,
        track_b_id=comparison.track_b_id,
        result=comparison.result,
        rating_a_before=comparison.rating_a_before,
        rating_b_before=comparison.rating_b_before,
        rating_a_after=comparison.rating_a_after,
        rating_b_after=comparison.rating_b_after,
    )
