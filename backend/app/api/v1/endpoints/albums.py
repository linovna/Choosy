from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from pydantic import StringConstraints
from sqlalchemy.orm import Session

from app.api.v1.endpoints.playlists import ranked_public
from app.core.dependencies import get_current_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.albums import AlbumPublic, AlbumRanking, TogetherHistory, TogetherRanking
from app.services.album_service import AlbumService
from app.services.deezer_service import DeezerService
from app.services.together_service import TogetherService

router = APIRouter(dependencies=[Depends(get_current_user)])

# Deezer limits the whole server: one person must not use it all.
limit_searches = limit_by_user("search", 20)


@router.get("", response_model=list[AlbumPublic])
def search_albums(
    q: str = Query("", max_length=100),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[AlbumPublic]:
    """Among the albums ranked here, most ranked first. Deezer is not asked."""
    return AlbumService().search(db, viewer=current_user, text=q)


@router.get("/deezer", response_model=list[AlbumPublic], dependencies=[Depends(limit_searches)])
def search_deezer(
    q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100), Query()],
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[AlbumPublic]:
    """Among all the albums of Deezer. To call once the typing stops, not at each letter."""
    return AlbumService().search_deezer(db, viewer=current_user, text=q, deezer=DeezerService())


@router.get("/{album_id}", response_model=AlbumRanking)
def get_album(
    album_id: int = Path(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> AlbumRanking:
    """The tracks of an album as everyone ranks them."""
    return AlbumService().get_ranking(db, viewer=current_user, album_id=album_id)


@router.get("/{album_id}/together", response_model=TogetherRanking)
def get_together(
    album_id: int = Path(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> TogetherRanking:
    """The ranking that the current user and their friends make together, from all their duels on this album."""
    found = TogetherService().get(db, viewer=current_user, album_id=album_id)
    return TogetherRanking(people=found.people, tracks=ranked_public(found.tracks))


@router.get("/{album_id}/together/history", response_model=TogetherHistory)
def get_together_history(
    album_id: int = Path(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    return TogetherService().history(db, viewer=current_user, album_id=album_id)
