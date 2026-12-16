from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import verify_password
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
        current_password: str | None,
        is_suggested: bool | None,
        visibility: str | None,
    ) -> AppUser:
        if user.is_guest:
            # A guest has no password: it gets one by creating its account.
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Guest accounts can't be edited")
        if username is not None:
            user.username = username
        if email is not None:
            email = email.lower()
            # The address signs in: whoever finds an open session must not take the account away with it.
            if email != user.email and not verify_password(current_password or "", user.password_hash):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The current password is wrong")
            user.email = email
        if is_suggested is not None:
            user.is_suggested = is_suggested
        if visibility is not None:
            user.visibility = visibility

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
