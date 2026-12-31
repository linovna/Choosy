import secrets
from datetime import UTC, date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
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

from app.core.config import get_settings
from app.core.security import NO_PASSWORD
from app.core.usernames import is_drawn
from app.db.base import Base

if TYPE_CHECKING:
    from app.models.playlist import Playlist


# Placeholder address of the guests, on a reserved domain (RFC 2606) that sign-up rejects.
GUEST_EMAIL_DOMAIN = "guest.invalid"

# No vowel, so no word, and nothing that looks like something else.
CODE_CHARACTERS = "bcdfghjkmnpqrstvwxz23456789"
CODE_LENGTH = 8


def draw_code() -> str:
    """By lot: numbers that follow each other would let anyone go through all the accounts."""
    return "".join(secrets.choice(CODE_CHARACTERS) for _ in range(CODE_LENGTH))


def _joining(context) -> date | None:
    return None if context.get_current_parameters().get("is_guest") else datetime.now(UTC).date()


class AppUser(Base):
    """Someone with an account, or a guest who has none yet."""

    __tablename__ = "app_user"
    __table_args__ = (
        CheckConstraint("visibility IN ('private', 'friends', 'public')", name="chk_user_visibility"),
        Index("idx_app_user_joined_on", "joined_on"),
        Index("idx_app_user_created_at", "created_at"),
    )

    user_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    # What the address of their profile ends with, whatever they are called.
    code: Mapped[str] = mapped_column(Text, unique=True, nullable=False, default=draw_code)
    # Several people may have the same.
    username: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    # Motif, colours and number of the drawing, see `pixel-avatar.ts`. Null: the one that goes with the id.
    avatar_design: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Their names on other networks, for whoever may see the profile, to write to people with the same taste.
    instagram: Mapped[str | None] = mapped_column(Text, nullable=True)
    tiktok: Mapped[str | None] = mapped_column(Text, nullable=True)
    snapchat: Mapped[str | None] = mapped_column(Text, nullable=True)
    # What their records look like: a skin they earned, or `ONE_OF_EACH`, of `core/skins.py`. Null: the classic one.
    record_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The same for the eyes of the app, which only they see.
    eyes_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # Whether friends of friends are told about this person.
    is_suggested: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    # Who sees the profile, with the playlists and albums that are not hidden.
    visibility: Mapped[str] = mapped_column(Text, nullable=False, server_default="public")
    # Everyone sees it until then, whatever `visibility` says: it closes by itself, since nothing reads it afterwards.
    open_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Deleted after a while, unless the visitor turns it into a real account.
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    # The day of the account, null for a guest; `created_at` is the arrival, as a guest for those who came that way.
    joined_on: Mapped[date | None] = mapped_column(Date, nullable=True, default=_joining)
    was_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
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

    @property
    def has_password(self) -> bool:
        return not self.password_hash.startswith(NO_PASSWORD)

    @property
    def has_drawn_name(self) -> bool:
        return is_drawn(self.username)

    @property
    def runs_choosy(self) -> bool:
        """Named in the settings of the server, and nowhere in the database: nothing in the app can give this right."""
        return not self.is_guest and self.email.lower() in get_settings().admin_emails

    @property
    def is_admin(self) -> bool:
        """In the test mode, never that of production, every account is: the people are made up."""
        return self.runs_choosy or (get_settings().test_mode and not self.is_guest)
