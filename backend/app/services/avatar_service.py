"""The picture of a person: a photo they send, or a drawing that the interface makes from a few words."""

import secrets

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.models.user_photo import UserPhoto
from app.services.image_service import make_square

# Twice the largest size on screen, for dense screens: about 20 KB in the database.
SIDE = 320
PHOTOS_PATH = "/api/v1/photos"


class AvatarService:
    def upload(self, db: Session, *, user: AppUser, content: bytes) -> AppUser:
        image = make_square(content, side=SIDE)
        self._remove_photo(db, user)
        token = secrets.token_urlsafe(24)
        db.add(UserPhoto(user_id=user.user_id, token=token, content=image))
        user.avatar_url = f"{PHOTOS_PATH}/{token}"
        db.commit()
        db.refresh(user)
        return user

    def choose(self, db: Session, *, user: AppUser, design: str) -> AppUser:
        """A drawing, which replaces the photo: nobody keeps one they no longer show."""
        self._remove_photo(db, user)
        user.avatar_design = design
        db.commit()
        db.refresh(user)
        return user

    def read(self, db: Session, *, token: str) -> bytes:
        content = db.scalar(select(UserPhoto.content).where(UserPhoto.token == token))
        if content is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
        return content

    @staticmethod
    def _remove_photo(db: Session, user: AppUser) -> None:
        # Locked: two photos sent together would both try to be the only one.
        db.refresh(user, with_for_update=True)
        db.execute(delete(UserPhoto).where(UserPhoto.user_id == user.user_id))
        user.avatar_url = None
