from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import BigInteger, Date, ForeignKey, Index, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.playlist_track import PlaylistTrack


class Track(Base):
    """A song of Deezer, shared by everyone who ranks it. It holds no rating."""

    __tablename__ = "track"
    __table_args__ = (Index("idx_track_album_id", "album_id"),)

    track_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str] = mapped_column(Text, nullable=False)
    # The name of its album, even when nobody ranks that album.
    album: Mapped[str] = mapped_column(Text, nullable=False)
    # Filled when someone opens or ranks the album. On Deezer, a track belongs to one album.
    album_id: Mapped[int | None] = mapped_column(
        ForeignKey("album.album_id", ondelete="SET NULL", name="fk_track_album"), nullable=True
    )
    album_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # That of its album. A playlist of Deezer does not tell it: `TrackService.release_date` asks once someone listens.
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    # The recording, whatever its number on Deezer. Null: saved before it was kept, or Deezer did not tell it yet.
    isrc: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False)
    preview_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    playlist_tracks: Mapped[list["PlaylistTrack"]] = relationship(
        "PlaylistTrack", back_populates="track", cascade="all, delete-orphan"
    )
