from datetime import date, datetime

from sqlalchemy import BigInteger, Date, DateTime, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.track import Track


class Album(Base):
    """An album of Deezer, shared by everyone who ranks it. The ratings are in the playlists."""

    __tablename__ = "album"

    # The Deezer id, as for the tracks.
    album_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str] = mapped_column(Text, nullable=False)
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    cover_med: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_big: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Last time the album and its tracks were taken from Deezer.
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    tracks: Mapped[list[Track]] = relationship(order_by=Track.album_position)
