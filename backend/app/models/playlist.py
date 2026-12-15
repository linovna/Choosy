from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.app_user import AppUser
    from app.models.comparison import Comparison
    from app.models.playlist_member import PlaylistMember
    from app.models.playlist_track import PlaylistTrack


class Playlist(Base):
    __tablename__ = "playlist"
    __table_args__ = (
        UniqueConstraint("user_id", "kind", "deezer_playlist_id", name="uq_playlist_user_deezer"),
        CheckConstraint("kind IN ('playlist', 'album')", name="chk_playlist_kind"),
        CheckConstraint("visibility IN ('private', 'friends', 'public')", name="chk_playlist_visibility"),
    )

    playlist_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_playlist_user"), nullable=False
    )
    # What it is on Deezer. An album is ranked exactly like a playlist.
    kind: Mapped[str] = mapped_column(Text, nullable=False, server_default="playlist")
    # Deezer id of the playlist or of the album: only unique along with the kind.
    deezer_playlist_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    # Of an album only.
    artist: Mapped[str | None] = mapped_column(Text, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    nb_tracks: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False)
    picture_med: Mapped[str | None] = mapped_column(Text, nullable=True)
    picture_big: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Who can look at it, besides the people who rank it.
    visibility: Mapped[str] = mapped_column(Text, nullable=False, server_default="private")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )
    # Last time the tracks were taken from Deezer, even if nothing had changed.
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    user: Mapped["AppUser"] = relationship("AppUser", back_populates="playlists")
    # The people who rank it along with the owner; none for a personal playlist.
    members: Mapped[list["PlaylistMember"]] = relationship(
        "PlaylistMember", back_populates="playlist", cascade="all, delete-orphan"
    )
    playlist_tracks: Mapped[list["PlaylistTrack"]] = relationship(
        "PlaylistTrack", back_populates="playlist", cascade="all, delete-orphan", passive_deletes=True
    )
    comparisons: Mapped[list["Comparison"]] = relationship(
        "Comparison", back_populates="playlist", cascade="all, delete-orphan", passive_deletes=True
    )

    @property
    def owner(self) -> "AppUser":
        return self.user
