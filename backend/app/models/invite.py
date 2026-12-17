from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.playlist import Playlist


class Invite(Base):
    """The link of a ranking, which its owner sends around. It lasts as long as the ranking."""

    __tablename__ = "invite"
    __table_args__ = (UniqueConstraint("playlist_id", "befriends", name="uq_invite_playlist_befriends"),)

    # Random: whoever has the address may compare with the ranking, even a hidden one.
    token: Mapped[str] = mapped_column(Text, primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_invite_playlist"), nullable=False
    )
    # The sender offers their friendship: whoever opens the link only has to accept it.
    befriends: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    playlist: Mapped[Playlist] = relationship(lazy="joined", innerjoin=True)
