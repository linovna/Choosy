from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.api.v1.router import router as v1_router
from app.core.config import get_settings


def _parts(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split(".") if part.isdecimal())


def refuse_old_apps(x_app_version: Annotated[str | None, Header(include_in_schema=False)] = None) -> None:
    """The mobile app says which version it is. A phone may keep one for years: it is told to update rather than left to
    fail. The site is always the latest, and says nothing."""
    if x_app_version and _parts(x_app_version) < _parts(get_settings().oldest_app):
        raise HTTPException(status_code=status.HTTP_426_UPGRADE_REQUIRED, detail="Update Choosy to go on")


api_router = APIRouter(dependencies=[Depends(refuse_old_apps)])
api_router.include_router(v1_router, prefix="/api/v1")
