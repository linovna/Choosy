from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from pydantic import StringConstraints
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_registered_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.albums import AlbumPublic, AlbumRanking
from app.schemas.social import FriendRanking
from app.services.album_service import AlbumService
from app.services.deezer_service import DeezerService
from app.services.playlist_service import PlaylistService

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


@router.get("/{album_id}/people", response_model=list[FriendRanking])
def list_people(
    album_id: int = Path(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> list[FriendRanking]:
    """Who ranks this album in public, friends or not, the most duels first."""
    return PlaylistService().list_public_rankings(db, viewer=current_user, kind="album", deezer_id=album_id)
