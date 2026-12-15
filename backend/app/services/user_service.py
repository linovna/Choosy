from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.app_user import AppUser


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
        is_suggested: bool | None,
        is_private: bool | None,
    ) -> AppUser:
        if user.is_guest:
            # A guest has no password: it gets one by creating its account.
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Guest accounts can't be edited")
        if username is not None:
            user.username = username
        if email is not None:
            user.email = email.lower()
        if is_suggested is not None:
            user.is_suggested = is_suggested
        if is_private is not None:
            user.is_private = is_private

        db.add(user)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Username or email already in use"
            ) from exc

        db.refresh(user)
        return user
