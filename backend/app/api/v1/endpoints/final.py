from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.limits import SKIPPED_DUEL
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.final import (
    ClearestFavouritePublic,
    FinalistPublic,
    FinalMatchup,
    FinalPublic,
    SubmitFinalResultRequest,
    SubmitFinalResultResponse,
)
from app.schemas.matchups import MAX_WAITING, RankingMove, TrackInMatchup, Waiting
from app.schemas.tracks import TrackPublic
from app.services.deezer_service import DeezerService
from app.services.final_service import FinalDuel, FinalService
from app.services.matchup_service import SKIPPED
from app.services.preview_service import DEEZER_TIMEOUT_SECONDS
from app.services.rate_limit_service import RateLimitService

router = APIRouter()


@router.get("", response_model=FinalPublic)
def get_final(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> FinalPublic:
    service = FinalService()
    final = service.load(db, user_id=current_user.user_id)
    order = final.order() if final.is_open else []
    tracks = {t.track_id: t for t in db.scalars(select(Track).where(Track.track_id.in_(order)))}
    sources = {final.finalists[t].playlist_id for t in order}
    playlists = {p.playlist_id: p for p in db.scalars(select(Playlist).where(Playlist.playlist_id.in_(sources)))}
    return FinalPublic(
        rankings_needed=service.rankings_needed(final),
        is_decided=final.is_decided,
        is_over=final.is_open and final.is_over,
        progress=final.progress if final.is_open else 0.0,
        finalists=[
            FinalistPublic(
                track=TrackPublic.model_validate(tracks[t]),
                playlist_id=final.finalists[t].playlist_id,
                playlist_title=playlists[final.finalists[t].playlist_id].title,
                is_settled=final.is_settled(t),
            )
            for t in order
        ],
    )


@router.get("/clearest", response_model=ClearestFavouritePublic | None)
def clearest_favourite(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> ClearestFavouritePublic | None:
    """`null` when no favourite stands out yet."""
    found = FinalService().clearest_favourite(db, user_id=current_user.user_id)
    return found and ClearestFavouritePublic(
        track=TrackPublic.model_validate(found.track),
        playlist_id=found.playlist.playlist_id,
        playlist_title=found.playlist.title,
        ratings=found.ratings,
    )


@router.get("/next", response_model=FinalMatchup)
def next_duel(
    waiting: list[Waiting] = Query(
        [],
        max_length=MAX_WAITING,
        description="The duels already on the device, oldest first: this one comes after them",
    ),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> FinalMatchup:
    """The next duel, with previews that play now. `409` until enough rankings are far enough."""
    duel = FinalService().get_next_duel(
        db, user_id=current_user.user_id, deezer=DeezerService(timeout=DEEZER_TIMEOUT_SECONDS), waiting=waiting
    )
    return _matchup(duel)


@router.post("/result", response_model=SubmitFinalResultResponse)
def submit_result(
    payload: SubmitFinalResultRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> SubmitFinalResultResponse:
    """Saves the answer, then gives the next duel in the same trip."""
    if payload.result == SKIPPED:
        RateLimitService().count(db, SKIPPED_DUEL, user=current_user)
    saved = FinalService().submit_result(
        db,
        user_id=current_user.user_id,
        track_a_id=payload.track_a_id,
        track_b_id=payload.track_b_id,
        result=payload.result,
        replaces=payload.replaces,
        key=payload.key,
        day=payload.day,
        waiting=payload.waiting,
    )
    return SubmitFinalResultResponse(
        comparison_id=saved.comparison_id,
        result=payload.result,
        rating_a_before=saved.before[0],
        rating_b_before=saved.before[1],
        rating_a_after=saved.after[0],
        rating_b_after=saved.after[1],
        progress=saved.final.progress,
        move=RankingMove.of(saved.move, saved.moved_tracks),
        next=saved.next_duel and _matchup(saved.next_duel),
    )


@router.delete("/{comparison_id}")
def undo_result(
    comparison_id: int,
    day: date | None = Query(None, description="The one said with the answer"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> dict[str, bool]:
    """Erase one's last duel in the final. `409` once another one was played."""
    FinalService().undo_result(db, user_id=current_user.user_id, comparison_id=comparison_id, day=day)
    return {"ok": True}


def _matchup(duel: FinalDuel) -> FinalMatchup:
    def side(track: Track) -> TrackInMatchup:
        return TrackInMatchup(
            track=TrackPublic.model_validate(track),
            elo_rating=duel.final.ratings[track.track_id].rating,
            matches_played=duel.final.played[track.track_id],
        )

    return FinalMatchup(track_a=side(duel.track_a), track_b=side(duel.track_b), is_over=duel.final.is_over)
