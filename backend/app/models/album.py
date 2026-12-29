import random
from datetime import date, datetime

from sqlalchemy import BigInteger, Date, DateTime, Index, Integer, Text, func, text
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.core.names import plain
from app.db.base import Base
from app.models.track import Track


class Album(Base):
    """An album of Deezer, shared by everyone who ranks it. The ratings are in the playlists."""

    __tablename__ = "album"
    __table_args__ = (
        # The most ranked albums, first or among those found by a word.
        Index("idx_album_nb_people", text("nb_people DESC"), postgresql_where=text("nb_people > 0")),
        Index("idx_album_plain_artist", "plain_artist"),
        Index("idx_album_lot", "lot"),
    )

    # The Deezer id, as for the tracks.
    album_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str] = mapped_column(Text, nullable=False)
    # Both without accents or capitals, to be searched.
    plain_title: Mapped[str] = mapped_column(Text, nullable=False)
    plain_artist: Mapped[str] = mapped_column(Text, nullable=False)
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    cover_med: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_big: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Last time the album and its tracks were taken from Deezer.
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    # The rankings that count for everyone, one per person: kept by `figures_service`.
    nb_people: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # From 0 to 1, by chance and for good: some albums are drawn among all without reading all of them.
    lot: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, default=random.random)

    tracks: Mapped[list[Track]] = relationship(order_by=Track.album_position)

    @validates("title", "artist")
    def _keep_plain(self, name: str, value: str) -> str:
        setattr(self, f"plain_{name}", plain(value))
        return value
