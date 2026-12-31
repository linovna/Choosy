from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.limits import SKIPPED_DUEL
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.playlist_track import PlaylistTrack
from app.schemas.matchups import (
    MAX_WAITING,
    NextMatchupResponse,
    NextMixMatchupResponse,
    RankingMove,
    SubmitMatchupResultRequest,
    SubmitMatchupResultResponse,
    TrackInMatchup,
    Waiting,
    WaitingInMix,
)
from app.schemas.tracks import TrackPublic
from app.services.ask_service import AskService
from app.services.deezer_service import DeezerService
from app.services.matchup_service import SKIPPED, MatchupService, NextDuel
from app.services.mix_service import MixKind
from app.services.preview_service import DEEZER_TIMEOUT_SECONDS
from app.services.push_service import Tell, get_tell
from app.services.rate_limit_service import RateLimitService

router = APIRouter()

AHEAD = "The duels already on the device, oldest first: this one comes after them"


@router.get("/next", response_model=NextMatchupResponse)
def next_matchup(
    playlist_id: int = Query(..., gt=0),
    waiting: list[Waiting] = Query([], max_length=MAX_WAITING, description=AHEAD),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> NextMatchupResponse:
    """The two tracks of the next duel, with previews that play now."""
    duel = MatchupService().get_next_matchup(
        db,
        user_id=current_user.user_id,
        playlist_id=playlist_id,
        deezer=DeezerService(timeout=DEEZER_TIMEOUT_SECONDS),
        waiting=waiting,
    )
    return _next_matchup(duel)


@router.get("/mix", response_model=NextMixMatchupResponse)
def next_in_mix(
    kind: MixKind = "classic",
    after: int | None = Query(None, ge=1, description="The ranking of the duel on screen, when asking ahead"),
    waiting: list[WaitingInMix] = Query([], max_length=MAX_WAITING, description=AHEAD),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> NextMixMatchupResponse:
    """The next duel, from any of one's rankings. A kind without anything to play gives the classic mix."""
    duel, kinds = MatchupService().get_next_in_mix(
        db,
        user_id=current_user.user_id,
        kind=kind,
        after=after,
        deezer=DeezerService(timeout=DEEZER_TIMEOUT_SECONDS),
        waiting=[(ranking, (a, b)) for ranking, a, b in waiting],
    )
    return NextMixMatchupResponse(**_next_matchup(duel).model_dump(), kinds=kinds)


def _next_matchup(duel: NextDuel) -> NextMatchupResponse:
    return NextMatchupResponse(
        playlist_id=duel.track_a.playlist_id,
        track_a=_track_in_matchup(duel.track_a),
        track_b=_track_in_matchup(duel.track_b),
        dose_done=duel.dose_done,
    )


def _track_in_matchup(pt: PlaylistTrack) -> TrackInMatchup:
    return TrackInMatchup(
        track=TrackPublic.model_validate(pt.track),
        elo_rating=pt.elo_rating,
        matches_played=pt.matches_played,
    )


@router.post("/result", response_model=SubmitMatchupResultResponse)
def submit_matchup_result(
    payload: SubmitMatchupResultRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
    tell: Tell = Depends(get_tell),
) -> SubmitMatchupResultResponse:
    """Saves the answer, then gives the next duel in the same trip."""
    if payload.result == SKIPPED:
        RateLimitService().count(db, SKIPPED_DUEL, user=current_user)
    # Read once: the commit would have the user loaded again.
    user_id, playlist_id = current_user.user_id, payload.playlist_id
    service = MatchupService()
    saved = service.submit_result(
        db,
        user_id=user_id,
        playlist_id=playlist_id,
        track_a_id=payload.track_a_id,
        track_b_id=payload.track_b_id,
        result=payload.result,
        first_heard=payload.first_heard,
        replaces=payload.replaces,
        key=payload.key,
        day=payload.day,
    )
    if saved.is_finished:
        AskService().tell_who_ranks_it_too(db, user=current_user, playlist_id=playlist_id, tell=tell)
    after = service.after_answer(db, user_id=user_id, playlist_id=playlist_id, move=saved.move, waiting=payload.waiting)
    comparison = saved.comparison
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
        nb_comparisons=after.nb_comparisons,
        placement_progress=after.placement_progress,
        nb_rounds=after.nb_rounds,
        record_progress=after.record_progress,
        move=RankingMove.of(saved.move, after.moved_tracks),
        next=after.next_duel and _next_matchup(after.next_duel),
    )


@router.delete("/{comparison_id}")
def undo_matchup_result(
    comparison_id: int,
    day: date | None = Query(None, description="The one said with the answer"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> dict[str, bool]:
    """Erase one's last duel in a playlist. `409` once another duel depends on it."""
    MatchupService().undo_result(db, user_id=current_user.user_id, comparison_id=comparison_id, day=day)
    return {"ok": True}
