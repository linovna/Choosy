"""The picture of a person: a drawing that the interface makes from a few words."""

from sqlalchemy.orm import Session

from app.models.app_user import AppUser


class AvatarService:
    def choose(self, db: Session, *, user: AppUser, design: str) -> AppUser:
        user.avatar_design = design
        db.commit()
        db.refresh(user)
        return user
