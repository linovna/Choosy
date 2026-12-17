from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser
from app.models.playlist import Playlist


class Invite(Base):
    """The link that someone sends around to compare with their ranking. It lasts as long as they rank the playlist."""

    __tablename__ = "invite"
    __table_args__ = (
        UniqueConstraint("playlist_id", "user_id", "befriends", name="uq_invite_playlist_user_befriends"),
        Index("idx_invite_user_id", "user_id"),
    )

    # Random: whoever has the address may compare with the ranking, even a hidden one.
    token: Mapped[str] = mapped_column(Text, primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_invite_playlist"), nullable=False
    )
    # The sender: the owner of the playlist, or a member.
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_invite_user"), nullable=False
    )
    # The sender offers their friendship: whoever opens the link only has to accept it.
    befriends: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    playlist: Mapped[Playlist] = relationship(lazy="joined", innerjoin=True)
    user: Mapped[AppUser] = relationship(lazy="joined", innerjoin=True)
