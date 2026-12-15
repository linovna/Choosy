from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Identity, Index, Integer, Text, desc, func
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Comparison(Base):
    __tablename__ = "comparison"
    __table_args__ = (
        CheckConstraint("result IN ('A', 'B', 'D')", name="chk_comparison_result"),
        CheckConstraint("track_a_id <> track_b_id", name="chk_comparison_distinct_tracks"),
        CheckConstraint(
            "rating_a_before >= 0 AND rating_b_before >= 0", name="chk_comparison_rating_before_nonnegative"
        ),
        CheckConstraint("rating_a_after >= 0 AND rating_b_after >= 0", name="chk_comparison_rating_after_nonnegative"),
        Index("idx_comparison_playlist_id", "playlist_id"),
        Index("idx_comparison_user_id", "user_id"),
        Index("idx_comparison_playlist_created_at", "playlist_id", desc("created_at")),
    )

    comparison_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_comparison_playlist"), nullable=False
    )
    # Who played the duel. Null once that account is deleted: the ratings still depend on the duel.
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="SET NULL", name="fk_comparison_user"), nullable=True
    )
    track_a_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_comparison_track_a"), nullable=False
    )
    track_b_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_comparison_track_b"), nullable=False
    )
    result: Mapped[str] = mapped_column(Text, nullable=False)
    rating_a_before: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_b_before: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_a_after: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    rating_b_after: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    playlist = relationship("Playlist", back_populates="comparisons")
    track_a = relationship("Track", foreign_keys=[track_a_id], back_populates="comparisons_as_a")
    track_b = relationship("Track", foreign_keys=[track_b_id], back_populates="comparisons_as_b")
