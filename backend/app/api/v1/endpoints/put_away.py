from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limited
from app.core.limits import PUT_AWAY
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.put_away import PutAway
from app.schemas.put_away import FriendId, PutAwayKind, PutAwayPublic, PutAwayRequest, TargetId
from app.services.put_away_service import PutAwayService

router = APIRouter()


@router.get("", response_model=list[PutAwayPublic])
def list_put_away(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> list[PutAway]:
    """What the current user no longer wants to be suggested, the latest first."""
    return PutAwayService().list_all(db, user_id=current_user.user_id)


@router.post("", response_model=list[PutAwayPublic], dependencies=[Depends(limited(PUT_AWAY))])
def put_away(
    payload: PutAwayRequest, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> list[PutAway]:
    """No longer suggested. Nobody is told."""
    user_id = current_user.user_id
    PutAwayService().add(db, user_id=user_id, **payload.model_dump())
    return PutAwayService().list_all(db, user_id=user_id)


@router.delete("/{kind}/{target_id}", response_model=list[PutAwayPublic])
def bring_back(
    kind: PutAwayKind,
    target_id: Annotated[TargetId, Path()],
    friend_id: Annotated[FriendId, Query()] = 0,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PutAway]:
    """It may be suggested again."""
    user_id = current_user.user_id
    PutAwayService().remove(db, user_id=user_id, kind=kind, target_id=target_id, friend_id=friend_id)
    return PutAwayService().list_all(db, user_id=user_id)
