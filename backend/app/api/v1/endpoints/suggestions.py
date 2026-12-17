from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.suggestions import ArtistSuggestion, SuggestionsResponse
from app.services.deezer_service import DeezerService
from app.services.suggestion_service import SuggestionService

router = APIRouter()

# Asked when the home page opens, and Deezer limits the whole server.
limit_artists = limit_by_user("artist", 10)


@router.get("", response_model=SuggestionsResponse)
def get_suggestions(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> SuggestionsResponse:
    """What to rank next, from what is ranked here. Deezer is not asked."""
    return SuggestionService().suggest(db, viewer=current_user)


@router.get("/artist", response_model=ArtistSuggestion | None, dependencies=[Depends(limit_artists)])
def get_artist_suggestion(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> ArtistSuggestion | None:
    """Other albums of an artist they rank, a different one each day. Apart, since it may wait for Deezer."""
    return SuggestionService().more_from_an_artist(db, viewer=current_user, deezer=DeezerService())
