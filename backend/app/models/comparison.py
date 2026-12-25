from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    desc,
    func,
)
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Comparison(Base):
    __tablename__ = "comparison"
    __table_args__ = (
        CheckConstraint("result IN ('A+', 'A', 'D', 'B', 'B+', 'S')", name="chk_comparison_result"),
        CheckConstraint("first_heard IN ('A', 'B')", name="chk_comparison_first_heard"),
        CheckConstraint("track_a_id <> track_b_id", name="chk_comparison_distinct_tracks"),
        UniqueConstraint("user_id", "key", name="uq_comparison_user_key"),
        Index("idx_comparison_user_id", "user_id"),
        Index("idx_comparison_playlist_created_at", "playlist_id", desc("created_at")),
        Index("idx_comparison_voice_id", "voice_id"),
        # Without them, deleting a track reads every duel, twice.
        Index("idx_comparison_track_a_id", "track_a_id"),
        Index("idx_comparison_track_b_id", "track_b_id"),
    )

    comparison_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_comparison_playlist"), nullable=False
    )
    # The ratings count one voice per person, even once their account is deleted and `user_id` is null.
    voice_id: Mapped[int] = mapped_column(
        ForeignKey("playlist_voice.voice_id", ondelete="CASCADE", name="fk_comparison_voice"), nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="SET NULL", name="fk_comparison_user"), nullable=True
    )
    # A was on the left.
    track_a_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_comparison_track_a"), nullable=False
    )
    track_b_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_comparison_track_b"), nullable=False
    )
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
