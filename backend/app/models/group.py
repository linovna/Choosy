from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    false,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser


class Group(Base):
    """People who put their rankings together, friends or not. The ranking itself is not kept: it follows each duel."""

    __tablename__ = "people_group"
    __table_args__ = (
        CheckConstraint("(kind IS NULL) = (deezer_id IS NULL)", name="ck_people_group_music"),
        Index("idx_people_group_plain_name", "plain_name"),
    )

    group_id: Mapped[int] = mapped_column(primary_key=True)
    # Random: the end of its address, which is also the link that invites.
    code: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    # Without accents or capitals, to be found.
    plain_name: Mapped[str] = mapped_column(Text, nullable=False)
    # Anyone finds it and joins. Otherwise the link is needed.
    is_open: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    # Around one album or playlist only. Written here: a playlist has no row of its own apart from the rankings of each.
    kind: Mapped[str | None] = mapped_column(String(8), nullable=True)
    deezer_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    artist: Mapped[str | None] = mapped_column(Text, nullable=True)
    picture_med: Mapped[str | None] = mapped_column(Text, nullable=True)
    picture_big: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )


class GroupMember(Base):
    """Someone in a group, who may manage it: see `GroupService`."""

    __tablename__ = "people_group_member"
    __table_args__ = (Index("idx_people_group_member_user_id", "user_id"),)

    group_id: Mapped[int] = mapped_column(
        ForeignKey("people_group.group_id", ondelete="CASCADE", name="fk_people_group_member_group"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_people_group_member_user"), primary_key=True
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    is_manager: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    # By a manager. The row stays: the link does not bring them back.
    removed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped[AppUser] = relationship()
