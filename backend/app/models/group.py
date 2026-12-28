from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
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
    """
    People who put their rankings together, friends or not, whatever the music. The rankings themselves are not kept:
    they follow each duel.
    """

    __tablename__ = "people_group"
    __table_args__ = (Index("idx_people_group_plain_name", "plain_name"),)

    group_id: Mapped[int] = mapped_column(primary_key=True)
    # Random: the end of its address, which is also the link that invites.
    code: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    # Without accents or capitals, to be found.
    plain_name: Mapped[str] = mapped_column(Text, nullable=False)
    # Anyone finds it and joins. Otherwise the link is needed.
    is_open: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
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


class GroupProposal(Base):
    """
    An album or a playlist that someone proposes to the group, to rank it together. It is written here: a playlist has
    no row of its own apart from the rankings of each.
    """

    __tablename__ = "people_group_music"

    group_id: Mapped[int] = mapped_column(
        ForeignKey("people_group.group_id", ondelete="CASCADE", name="fk_people_group_music_group"), primary_key=True
    )
    kind: Mapped[str] = mapped_column(String(8), primary_key=True)
    deezer_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str | None] = mapped_column(Text, nullable=True)
    picture_med: Mapped[str | None] = mapped_column(Text, nullable=True)
    picture_big: Mapped[str | None] = mapped_column(Text, nullable=True)
    proposed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="SET NULL", name="fk_people_group_music_user"), nullable=True
    )
    proposed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )


class GroupInvite(Base):
    """A friend whom a member invites inside the app. They count in the group once they accept: `GroupMember`."""

    __tablename__ = "people_group_invite"
    __table_args__ = (Index("idx_people_group_invite_user_id", "user_id"),)

    group_id: Mapped[int] = mapped_column(
        ForeignKey("people_group.group_id", ondelete="CASCADE", name="fk_people_group_invite_group"), primary_key=True
    )
    # The friend.
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_people_group_invite_user"), primary_key=True
    )
    invited_by_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_people_group_invite_sender"), primary_key=True
    )
    invited_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    # By the sender, or a manager. The row stays: inviting again does not undo what the friend put away.
    taken_back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # By the friend, for good: whoever invited sees it declined.
    put_away_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
