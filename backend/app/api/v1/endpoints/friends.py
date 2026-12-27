from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.api.v1.endpoints.playlists import ranked_public
from app.core.dependencies import get_registered_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.playlists import Kind
from app.schemas.social import (
    FriendActivity,
    FriendRanking,
    FriendRequest,
    FriendsResponse,
    FriendTaste,
    SimilarPerson,
    SuggestedFriend,
    UserSummary,
)
from app.schemas.together import TogetherHistory, TogetherRanking
from app.services.friend_service import FriendService
from app.services.playlist_service import PlaylistService
from app.services.push_service import Tell, get_tell
from app.services.taste_service import TasteService
from app.services.together_service import TogetherService

router = APIRouter()

# Enough for a whole class in an evening, not for writing to everyone.
limit_requests = limit_by_user("friend", 30, seconds=60 * 60)


@router.get("", response_model=FriendsResponse)
def list_friends(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> FriendsResponse:
    return FriendService().list_friends(db, user_id=current_user.user_id)


@router.get("/suggestions", response_model=list[SuggestedFriend])
def suggest_friends(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> list[SuggestedFriend]:
    """Friends of friends, most friends in common first."""
    return FriendService().suggestions(db, user_id=current_user.user_id)


@router.get("/similar", response_model=list[SimilarPerson])
def suggest_similar_people(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> list[SimilarPerson]:
    """Strangers with nearly the same taste, the closest first."""
    return TasteService().similar(db, viewer=current_user)


@router.get("/tastes", response_model=list[FriendTaste])
def compare_friends(
    db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> list[FriendTaste]:
    """How compatible each friend is. Apart from the list of friends, which every page asks for."""
    return TasteService().among_friends(db, viewer=current_user)


@router.get("/search", response_model=list[UserSummary])
def search_people(
    q: str = Query(..., min_length=1, max_length=50),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> list[UserSummary]:
    """People whose name is close to the text, the closest first."""
    return FriendService().search(db, user_id=current_user.user_id, text=q)


@router.get("/rankings", response_model=list[FriendRanking])
def list_friend_rankings(
    kind: Kind,
    deezer_id: int = Query(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> list[FriendRanking]:
    """The friends who rank this album or Deezer playlist, most duels first."""
    return TasteService().friend_rankings(db, viewer=current_user, kind=kind, deezer_id=deezer_id)


@router.get("/together", response_model=TogetherRanking)
def get_together(
    kind: Kind,
    deezer_id: int = Query(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> TogetherRanking:
    """The ranking that the current user and their friends make together, from all their duels on this music."""
    found = TogetherService().get(db, viewer=current_user, kind=kind, deezer_id=deezer_id)
    return TogetherRanking(people=found.people, tracks=ranked_public(found.tracks))


@router.get("/together/history", response_model=TogetherHistory)
def get_together_history(
    kind: Kind,
    deezer_id: int = Query(..., gt=0, lt=2**63),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
):
    return TogetherService().history(db, viewer=current_user, kind=kind, deezer_id=deezer_id)


@router.get("/activity", response_model=list[FriendActivity])
def list_friend_activity(
    mine: bool = Query(False, description="Only the music that the current user ranks too, with how alike they are"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> list[FriendActivity]:
    """What friends ranked lately, the latest first."""
    if mine:
        return TasteService().friend_activity(db, viewer=current_user)
    return PlaylistService().list_friend_activity(db, viewer=current_user)


@router.post("", response_model=FriendsResponse, dependencies=[Depends(limit_requests)])
def request_friend(
    payload: FriendRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
    tell: Tell = Depends(get_tell),
) -> FriendsResponse:
    """Sends a request, or accepts the one this person already sent."""
    user_id = current_user.user_id
    FriendService().request(db, user=current_user, code=payload.code, tell=tell)
    return FriendService().list_friends(db, user_id=user_id)


@router.post("/{user_id}/accept", response_model=FriendsResponse)
def accept_friend(
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> FriendsResponse:
    FriendService().accept(db, user_id=current_user.user_id, other_id=user_id)
    return FriendService().list_friends(db, user_id=current_user.user_id)


@router.delete("/{user_id}", response_model=FriendsResponse)
def remove_friend(
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> FriendsResponse:
    """Ends a friendship, declines a request or takes one back."""
    FriendService().remove(db, user_id=current_user.user_id, other_id=user_id)
    return FriendService().list_friends(db, user_id=current_user.user_id)
