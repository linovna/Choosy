from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser


class PlaylistMember(Base):
    """Someone who ranks a playlist along with its owner. The owner has no row here."""

    __tablename__ = "playlist_member"
    __table_args__ = (Index("idx_playlist_member_user_id", "user_id"),)

    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_playlist_member_playlist"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_playlist_member_user"), primary_key=True
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    playlist = relationship("Playlist", back_populates="members")
    user: Mapped[AppUser] = relationship()
