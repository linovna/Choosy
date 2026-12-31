from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from pydantic import StringConstraints
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limited, visitor
from app.core.limits import DEEZER_SEARCH, OPENED_ALBUM
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.albums import AlbumPublic, AlbumRanking, ArtistAlbum
from app.services.album_service import AlbumService
from app.services.deezer_service import DeezerService, ImportDeezer
from app.services.rate_limit_service import RateLimitService

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("", response_model=list[AlbumPublic])
def search_albums(
    q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100), Query()],
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[AlbumPublic]:
    """Among the albums ranked here, most ranked first. Deezer is not asked."""
    return AlbumService().search(db, viewer=current_user, text=q)


@router.get("/discover", response_model=list[AlbumPublic])
def discover_albums(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> list[AlbumPublic]:
    """Some albums of Choosy that the current user does not have, others each time. Deezer is not asked."""
    return AlbumService().discover(db, viewer=current_user)


@router.get("/deezer", response_model=list[AlbumPublic], dependencies=[Depends(limited(DEEZER_SEARCH))])
def search_deezer(
    q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100), Query()],
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> Sequence[AlbumPublic]:
    """Among all the albums of Deezer. To call once the typing stops, not at each letter."""
    return AlbumService().search_deezer(db, viewer=current_user, text=q, deezer=DeezerService())


@router.get("/artist", response_model=list[ArtistAlbum], dependencies=[Depends(limited(DEEZER_SEARCH))])
def albums_of_artist(
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200), Query()],
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[ArtistAlbum]:
    """All the albums of an artist, the latest first. Empty when Deezer has nobody by exactly that name."""
    return AlbumService().of_artist(db, viewer=current_user, name=name, deezer=DeezerService())


@router.get("/{album_id}", response_model=AlbumRanking)
def get_album(
    album_id: int = Path(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
    address: str = Depends(visitor),
) -> AlbumRanking:
    """The tracks of any album of Deezer, as everyone ranks them, or in its order when nobody does."""

    def count_opening() -> None:
        RateLimitService().count(db, OPENED_ALBUM, user=current_user, address=address)

    return AlbumService().get_ranking(
        db, viewer=current_user, album_id=album_id, deezer=ImportDeezer(db), count_opening=count_opening
    )
