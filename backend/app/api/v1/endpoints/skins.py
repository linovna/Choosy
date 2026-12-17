from datetime import UTC, tzinfo
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.core.skins import EYES, SKINS
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.skins import SkinChoice, SkinPublic
from app.schemas.users import UserPublic
from app.services.skin_service import SkinService

router = APIRouter()


def _zone(name: str) -> tzinfo:
    """UTC for a name unknown here: a browser may know newer ones."""
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return UTC


@router.get("/skins", response_model=list[SkinPublic])
def list_skins(
    zone: str = Query(default="UTC", max_length=64, description="Time zone of the browser, such as Europe/Paris"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[SkinPublic]:
    """The whole collection. Those just earned are given here."""
    return SkinService().collection(db, user=current_user, zone=_zone(zone))


@router.post("/skins/seen", status_code=status.HTTP_204_NO_CONTENT)
def mark_skins_seen(
    kind: Literal["records", "eyes"] = Query(description="Whose skins were shown"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> None:
    SkinService().mark_seen(db, user=current_user, names=EYES if kind == "eyes" else SKINS)


def in_test_mode() -> None:
    if not get_settings().test_mode:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")


@router.post("/skins/all", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(in_test_mode)])
def unlock_skins(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> None:
    """Every skin, earned or not, to see them all. In test mode only: 404 otherwise."""
    SkinService().unlock_all(db, user=current_user)


@router.delete("/skins/all", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(in_test_mode)])
def lock_skins(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> None:
    """Back to those that were earned. In test mode only: 404 otherwise."""
    SkinService().keep_earned(db, user=current_user)


@router.put("/users/me/skin", response_model=UserPublic)
def choose_skin(
    payload: SkinChoice, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> AppUser:
    """What the records of this person look like, for them and on their profile, or the large eyes of the app, for them:
    the name tells which."""
    return SkinService().choose(db, user=current_user, skin=payload.skin)
