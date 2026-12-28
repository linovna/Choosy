from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    Integer,
    Text,
    desc,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Comparison(Base):
    """A duel between two songs of a ranking, with their ratings before and after: they can be rebuilt from it."""

    __tablename__ = "comparison"
    __table_args__ = (
        CheckConstraint("result IN ('A+', 'A', 'D', 'B', 'B+', 'S')", name="chk_comparison_result"),
        CheckConstraint("first_heard IN ('A', 'B')", name="chk_comparison_first_heard"),
        CheckConstraint("track_a_id <> track_b_id", name="chk_comparison_distinct_tracks"),
        # A duel is between two tracks of its ranking. Without an index: a ranking finds its duels by the one below.
        ForeignKeyConstraint(
            ["playlist_id", "track_a_id"],
            ["playlist_track.playlist_id", "playlist_track.track_id"],
            ondelete="CASCADE",
            name="fk_comparison_track_a",
        ),
        ForeignKeyConstraint(
            ["playlist_id", "track_b_id"],
            ["playlist_track.playlist_id", "playlist_track.track_id"],
            ondelete="CASCADE",
            name="fk_comparison_track_b",
        ),
        Index("idx_comparison_playlist_created_at", "playlist_id", desc("created_at")),
        Index("uq_comparison_key", "playlist_id", "key", unique=True, postgresql_where=text("key IS NOT NULL")),
    )

    comparison_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_comparison_playlist"), nullable=False
    )
    # A was on the left.
    track_a_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    track_b_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    # "+" for "much better", "D" for "can't choose", "S" for skipped: that one changes no rating and is not counted.
    result: Mapped[str] = mapped_column(Text, nullable=False)
    # The side whose preview played first, to measure one day whether it has an advantage.
    first_heard: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Made by the device for this answer: sent twice, it counts once.
    key: Mapped[str | None] = mapped_column(Text, nullable=True)
    # What the person saw move. The ratings also change at each full refit, which no duel records.
    rating_a_before: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_b_before: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_a_after: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_b_after: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    playlist = relationship("Playlist", back_populates="comparisons")
