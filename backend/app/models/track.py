from typing import TYPE_CHECKING

from sqlalchemy import BigInteger, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.comparison import Comparison
    from app.models.playlist_track import PlaylistTrack


class Track(Base):
    __tablename__ = "track"

    track_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str] = mapped_column(Text, nullable=False)
    album: Mapped[str] = mapped_column(Text, nullable=False)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False)
    preview_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    playlist_tracks: Mapped[list["PlaylistTrack"]] = relationship(
        "PlaylistTrack", back_populates="track", cascade="all, delete-orphan"
    )
    comparisons_as_a: Mapped[list["Comparison"]] = relationship(
        "Comparison", foreign_keys="Comparison.track_a_id", back_populates="track_a"
    )
    comparisons_as_b: Mapped[list["Comparison"]] = relationship(
        "Comparison", foreign_keys="Comparison.track_b_id", back_populates="track_b"
    )
