from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.api.v1.endpoints.playlists import ranked_public
from app.core.dependencies import get_current_user, get_registered_user, limited
from app.core.limits import FIND_GROUPS, JOIN_GROUP, NEW_ACCOUNT, NEW_GROUP
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.groups import (
    GroupCard,
    GroupJoined,
    GroupPage,
    GroupPreview,
    GroupRanking,
    GroupRequest,
    GroupUpdate,
)
from app.schemas.playlists import Kind
from app.schemas.together import TogetherHistory
from app.services.group_service import GroupService

router = APIRouter()

Code = Path(..., max_length=64)
DeezerId = Query(..., gt=0, lt=2**63)


@router.get("", response_model=list[GroupCard])
def list_groups(db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)) -> list[GroupCard]:
    """Those the current user is in, the latest first."""
    return GroupService().list_mine(db, user=current_user)


@router.post("", response_model=GroupPage, dependencies=[Depends(limited(NEW_GROUP))])
def create_group(
    payload: GroupRequest,
    db: Session = Depends(get_db),
    # A guest disappears, and nobody would manage the group.
    current_user: AppUser = Depends(get_registered_user),
) -> GroupPage:
    return GroupService().create(db, user=current_user, wanted=payload)


@router.get("/search", response_model=list[GroupCard], dependencies=[Depends(limited(FIND_GROUPS))])
def search_groups(
    q: str = Query(..., min_length=1, max_length=50),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[GroupCard]:
    """Open groups, and those of the current user, whose name is close to the text."""
    return GroupService().search(db, viewer=current_user, text=q)


@router.get("/about", response_model=list[GroupCard])
def list_groups_about(
    kind: Kind,
    deezer_id: int = DeezerId,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[GroupCard]:
    """The groups of the current user that rank this music together."""
    return GroupService().list_about(db, user=current_user, kind=kind, deezer_id=deezer_id)


@router.get("/{code}", response_model=GroupPage)
def get_group(
    code: str = Code, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> GroupPage:
    return GroupService().page(db, viewer=current_user, code=code)


@router.get("/{code}/preview", response_model=GroupPreview)
def preview_group(code: str = Code, db: Session = Depends(get_db)) -> GroupPreview:
    """Without a session."""
    return GroupService().preview(db, code=code)


@router.patch("/{code}", response_model=GroupPage)
def update_group(
    payload: GroupUpdate,
    code: str = Code,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> GroupPage:
    return GroupService().update(db, user=current_user, code=code, wanted=payload)


@router.delete("/{code}", status_code=status.HTTP_204_NO_CONTENT)
def end_group(
    code: str = Code, db: Session = Depends(get_db), current_user: AppUser = Depends(get_registered_user)
) -> None:
    """For everyone. The rankings of each stay theirs."""
    GroupService().end(db, user=current_user, code=code)


@router.post(
    "/{code}/guest",
    response_model=GroupJoined,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limited(NEW_ACCOUNT))],
)
def join_as_guest(code: str = Code, db: Session = Depends(get_db)) -> GroupJoined:
    """A guest account in the group, for someone signed out."""
    return GroupService().join_as_guest(db, code=code)


@router.post("/{code}/join", response_model=GroupJoined, dependencies=[Depends(limited(JOIN_GROUP))])
def join_group(
    code: str = Code, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> GroupJoined:
    return GroupService().join(db, user=current_user, code=code)


@router.post("/{code}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_group(
    code: str = Code, db: Session = Depends(get_db), current_user: AppUser = Depends(get_current_user)
) -> None:
    """The last one to leave ends the group."""
    GroupService().leave(db, user=current_user, code=code)


@router.delete("/{code}/members/{user_id}", response_model=GroupPage)
def remove_member(
    code: str = Code,
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> GroupPage:
    return GroupService().remove(db, user=current_user, code=code, member_id=user_id)


@router.put("/{code}/managers/{user_id}", response_model=GroupPage)
def name_manager(
    code: str = Code,
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> GroupPage:
    return GroupService().set_manager(db, user=current_user, code=code, member_id=user_id, is_manager=True)


@router.delete("/{code}/managers/{user_id}", response_model=GroupPage)
def unname_manager(
    code: str = Code,
    user_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_registered_user),
) -> GroupPage:
    return GroupService().set_manager(db, user=current_user, code=code, member_id=user_id, is_manager=False)


@router.get("/{code}/ranking", response_model=GroupRanking)
def get_group_ranking(
    kind: Kind,
    code: str = Code,
    deezer_id: int = DeezerId,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> GroupRanking:
    """The ranking that the members make together, from all their duels on this music."""
    found, people = GroupService().ranking(db, viewer=current_user, code=code, kind=kind, deezer_id=deezer_id)
    return GroupRanking(people=people, nb_people=len(found.people), tracks=ranked_public(found.tracks))


@router.get("/{code}/ranking/history", response_model=TogetherHistory, dependencies=[Depends(get_current_user)])
def get_group_history(kind: Kind, code: str = Code, deezer_id: int = DeezerId, db: Session = Depends(get_db)):
    return GroupService().history(db, code=code, kind=kind, deezer_id=deezer_id)
