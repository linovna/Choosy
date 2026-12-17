from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    ColumnElement,
    DateTime,
    Identity,
    Index,
    Integer,
    Text,
    false,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.playlist import Playlist


# Placeholder address of the guests, on a reserved domain (RFC 2606) that sign-up rejects.
GUEST_EMAIL_DOMAIN = "guest.invalid"


class AppUser(Base):
    __tablename__ = "app_user"
    __table_args__ = (CheckConstraint("visibility IN ('private', 'friends', 'public')", name="chk_user_visibility"),)

    user_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    username: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    # The address of the photo in `user_photo`. Without one, the drawing is shown.
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Motif, colours and number of the drawing, see `pixel-avatar.ts`. Null: the one that goes with the id.
    avatar_design: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Their names on other networks, for whoever may see the profile, to write to people with the same taste.
    instagram: Mapped[str | None] = mapped_column(Text, nullable=True)
    tiktok: Mapped[str | None] = mapped_column(Text, nullable=True)
    snapchat: Mapped[str | None] = mapped_column(Text, nullable=True)
    # What their records look like, among the skins they earned: `core/skins.py`. Null: the classic one.
    record_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The same for the large eyes of the app, which only they see.
    eyes_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # Whether friends of friends are told about this person.
    is_suggested: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    # Who sees the profile, with the playlists and albums that are not hidden.
    visibility: Mapped[str] = mapped_column(Text, nullable=False, server_default="public")
    # Deleted after a while, unless the visitor turns it into a real account.
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    # On Deezer: where to choose what to import. For this person only, never shown to the others.
    deezer_profile_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )

    playlists: Mapped[list["Playlist"]] = relationship("Playlist", back_populates="user", cascade="all, delete-orphan")


# "Lea" and "lea" are the same person: people are found by username.
Index("uq_app_user_username_lower", func.lower(AppUser.username), unique=True)


def has_username(username: str) -> ColumnElement[bool]:
    return func.lower(AppUser.username) == func.lower(username)
