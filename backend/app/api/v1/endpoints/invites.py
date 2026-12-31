from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_registered_user, is_in_app, limited
from app.core.language import Language
from app.core.limits import ASK, INVITE_CARD, NEW_ACCOUNT, OPEN_INVITE
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.invites import (
    AskRequest,
    InviteAsks,
    InviteComparison,
    InviteGroup,
    InviteLink,
    InviteName,
    InviteNews,
    InvitePublic,
    InviteRequest,
    InviteStarted,
)
from app.services.ask_service import AskService
from app.services.invite_card import InviteCard
from app.services.invite_service import InviteService
from app.services.push_service import Tell, get_tell

router = APIRouter()

Token = Path(..., max_length=64)


@router.post("/playlists/{playlist_id}/invites", response_model=InviteLink)
def create_invite(
    payload: InviteRequest,
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    # A guest disappears, and the link with them.
    current_user: AppUser = Depends(get_registered_user),
) -> InviteLink:
    """The link to send. The same one each time."""
    return InviteService().link(db, user=current_user, playlist_id=playlist_id, befriends=payload.befriends)


@router.get("/invites", response_model=list[InviteNews])
def get_news(db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)) -> list[InviteNews]:
    """Who answered the links of the current user since they last looked."""
    return InviteService().news(db, user=current_user)


@router.get("/invites/asks", response_model=InviteAsks)
def list_asks(db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)) -> InviteAsks:
    """The albums that friends ask the current user to rank, and those they asked their friends."""
    return AskService().list_asks(db, user=current_user)


@router.post("/playlists/{playlist_id}/asks", response_model=InviteAsks, dependencies=[Depends(limited(ASK))])
def ask_friend(
    payload: AskRequest,
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
    tell: Tell = Depends(get_tell),
) -> InviteAsks:
    """Asks a friend to rank an album that the current user ranks. Once: asking again changes nothing."""
    AskService().ask(db, user=current_user, playlist_id=playlist_id, friend_id=payload.user_id, tell=tell)
    return AskService().list_asks(db, user=current_user)


@router.delete("/playlists/{playlist_id}/asks/{user_id}", response_model=InviteAsks)
def take_back_ask(
    playlist_id: int = Path(..., gt=0),
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> InviteAsks:
    AskService().take_back(db, user=current_user, playlist_id=playlist_id, friend_id=user_id)
    return AskService().list_asks(db, user=current_user)


@router.delete("/invites/{token}/ask", response_model=InviteAsks)
def put_ask_away(
    token: str = Token, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> InviteAsks:
    """What a friend asked no longer shows. They are not told."""
    AskService().put_away(db, user=current_user, token=token)
    return AskService().list_asks(db, user=current_user)


@router.get("/invites/{token}", response_model=InvitePublic)
def get_invite(token: str = Token, db: Session = Depends(get_db)) -> InvitePublic:
    """Without a session."""
    return InviteService().show(db, token=token)


@router.get(
    "/invites/{token}/card.jpg",
    response_class=Response,
    responses={200: {"content": {"image/jpeg": {}}}},
    dependencies=[Depends(limited(INVITE_CARD))],
)
def get_card(token: str = Token, language: Language = "en", db: Session = Depends(get_db)) -> Response:
    """The image that messages show with the link. The language is in its address, since caches keep it."""
    picture = InviteService().read(db, token=token).playlist.picture_big
    return Response(
        InviteCard().draw(db, picture=picture, language=language),
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400, s-maxage=86400", "X-Content-Type-Options": "nosniff"},
    )


@router.post(
    "/invites/{token}/guest",
    response_model=InviteStarted,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limited(NEW_ACCOUNT))],
)
def start_as_guest(
    token: str = Token, db: Session = Depends(get_db), in_app: bool = Depends(is_in_app)
) -> InviteStarted:
    """A guest account with this music to rank, for someone signed out."""
    return InviteService().start_as_guest(db, token=token, in_app=in_app)


@router.post("/invites/{token}/start", response_model=InviteStarted, dependencies=[Depends(limited(OPEN_INVITE))])
def start(
    token: str = Token, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> InviteStarted:
    return InviteService().start(db, user=current_user, token=token)


@router.get("/invites/{token}/comparison", response_model=InviteComparison)
def compare(
    token: str = Token,
    person: int | None = Query(None, gt=0, description="Someone else who answered, instead of the sender"),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
    tell: Tell = Depends(get_tell),
) -> InviteComparison:
    """How much the current user agrees with the sender, once both have played enough."""
    return InviteService().compare(db, user=current_user, token=token, with_id=person, tell=tell)


@router.get("/invites/{token}/group", response_model=InviteGroup)
def get_group(
    token: str = Token, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> InviteGroup:
    """Everyone who answered. Once the sender looks at it, these answers are no longer news."""
    return InviteService().group(db, user=current_user, token=token)


@router.put("/invites/{token}/name", status_code=status.HTTP_204_NO_CONTENT)
def set_name(
    payload: InviteName,
    token: str = Token,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> None:
    """What a guest is called by the sender and the others."""
    InviteService().name(db, user=current_user, token=token, name=payload.name)


@router.post("/invites/{token}/friend", status_code=status.HTTP_204_NO_CONTENT)
def befriend(
    token: str = Token, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> None:
    """Accepts the friendship offered with the link."""
    InviteService().befriend(db, user=current_user, token=token)
