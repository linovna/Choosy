from collections.abc import Mapping, Sequence
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import ObjectDeletedError

from app.core.moderation import why_not_named
from app.core.security import verify_password
from app.models.app_user import AppUser
from app.models.feedback import Feedback
from app.models.group import Group, GroupMember
from app.models.playlist import Playlist
from app.schemas.auth import AppleProof
from app.services import activity_service, figures_service
from app.services.apple_service import AppleService


def delete_users(db: Session, user_ids: Sequence[int]) -> None:
    """With all that is theirs: the database deletes the rest along. The caller commits."""
    activity_service.leaving(db, user_ids)
    # Before the accounts: otherwise each duel is first rewritten without its author, then deleted.
    figures_service.delete_rankings(db, Playlist.user_id.in_(user_ids))
    groups = db.scalars(select(GroupMember.group_id).where(GroupMember.user_id.in_(user_ids))).all()
    db.execute(delete(AppUser).where(AppUser.user_id.in_(user_ids)))
    end_empty_groups(db, groups)


def end_empty_groups(db: Session, group_ids: Sequence[int]) -> None:
    """A group ends with its last member. The caller commits."""
    if group_ids:
        db.execute(
            delete(Group).where(
                Group.group_id.in_(group_ids),
                ~select(GroupMember.user_id)
                .where(GroupMember.group_id == Group.group_id, GroupMember.removed_at.is_(None))
                .exists(),
            )
        )


class UserService:
    def get_user_by_id(self, db: Session, *, user_id: int) -> AppUser:
        user = db.scalar(select(AppUser).where(AppUser.user_id == user_id))
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User is inactive")
        return user

    def update_me(
        self,
        db: Session,
        *,
        user: AppUser,
        username: str | None,
        email: str | None,
        current_password: str | None,
        is_suggested: bool | None,
        visibility: str | None,
        open_hours: int | None,
        socials: Mapping[str, str | None],
    ) -> AppUser:
        if user.is_guest:
            # A guest has no password: it gets one by creating its account.
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Guest accounts can't be edited")
        if username is not None and username != user.username:
            if refusal := why_not_named(username):
                raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=refusal)
            user.username = username
        if email is not None:
            # The address signs in: whoever finds an open session must not take the account away with it.
            if email != user.email and not user.has_password:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Choose a password first")
            if email != user.email and not verify_password(current_password or "", user.password_hash):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
            user.email = email
        if is_suggested is not None:
            user.is_suggested = is_suggested
        if visibility is not None:
            figures_service.lock_rankings_of(db, user.user_id)
            user.visibility = visibility
            # A choice made for good replaces the one made for now.
            user.open_until = None
        if open_hours is not None:
            user.open_until = datetime.now(UTC) + timedelta(hours=open_hours) if open_hours else None
        for network, name in socials.items():
            if name is not None:
                setattr(user, network, name or None)

        db.add(user)
        try:
            if visibility is not None:
                figures_service.recount(db, Playlist.user_id == user.user_id)
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use") from exc

        db.refresh(user)
        return user

    @staticmethod
    def confirm(db: Session, *, user: AppUser, password: str | None, apple: AppleProof | None) -> None:
        """That the person is there, and not someone who found an open session: their password, or Apple again."""
        try:
            if user.is_guest:
                right = False
            elif apple:
                right = AppleService.confirms(db, user, apple)
            else:
                right = verify_password(password or "", user.password_hash)
        except ObjectDeletedError as exc:
            # The account was deleted meanwhile, by the same request sent twice.
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found") from exc
        if not right:
            detail = "This Apple account does not open this account" if apple else "The current password is wrong"
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)

    def delete_me(self, db: Session, *, user: AppUser) -> list[str]:
        """Once the person is `confirmed`. Gives what Apple must be told to forget: see `AppleService.forget`."""
        user_id = user.user_id
        tokens = AppleService.tokens_of(db, user_id)
        db.execute(delete(Feedback).where(Feedback.user_id == user_id))
        delete_users(db, [user_id])
        db.commit()
        return tokens
