from collections.abc import Mapping, Sequence

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import ObjectDeletedError

from app.core.moderation import why_not_named
from app.core.security import verify_password
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.services import activity_service, figures_service


def delete_users(db: Session, user_ids: Sequence[int]) -> None:
    """With all that is theirs: the database deletes the rest along. The caller commits."""
    activity_service.leaving(db, user_ids)
    # Before the accounts: otherwise each duel is first rewritten without its author, then deleted.
    albums = db.scalars(delete(Playlist).where(Playlist.user_id.in_(user_ids)).returning(Playlist.album_id)).all()
    figures_service.recount_albums(db, albums)
    db.execute(delete(AppUser).where(AppUser.user_id.in_(user_ids)))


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
            if email != user.email and not verify_password(current_password or "", user.password_hash):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
            user.email = email
        if is_suggested is not None:
            user.is_suggested = is_suggested
        if visibility is not None:
            figures_service.lock_rankings_of(db, user.user_id)
            user.visibility = visibility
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

    def delete_me(self, db: Session, *, user: AppUser, current_password: str) -> None:
        try:
            user_id = user.user_id
            right = not user.is_guest and verify_password(current_password, user.password_hash)
        except ObjectDeletedError as exc:
            # Sent twice: the other request was faster.
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found") from exc
        if not right:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
        delete_users(db, [user_id])
        db.commit()
