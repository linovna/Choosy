from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    false,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FinalComparison(Base):
    """A duel of someone's final, between tracks of any of their rankings.

    Nothing else of the final is kept: who takes part and in what order is computed from these duels and from the
    rankings, so that both always agree.
    """

    __tablename__ = "final_comparison"
    __table_args__ = (
        CheckConstraint("result IN ('A+', 'A', 'D', 'B', 'B+', 'S')", name="chk_final_comparison_result"),
        CheckConstraint("track_a_id <> track_b_id", name="chk_final_comparison_distinct_tracks"),
        UniqueConstraint("user_id", "key", name="uq_final_comparison_user_key"),
        Index("idx_final_comparison_user_id", "user_id"),
        # Without them, deleting a track reads every duel, twice.
        Index("idx_final_comparison_track_a_id", "track_a_id"),
        Index("idx_final_comparison_track_b_id", "track_b_id"),
    )

    comparison_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_final_comparison_user"), nullable=False
    )
    # A was on the left.
    track_a_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_final_comparison_track_a"), nullable=False
    )
    track_b_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_final_comparison_track_b"), nullable=False
    )
    # The same answers as in `comparison`.
    result: Mapped[str] = mapped_column(Text, nullable=False)
    # Made by the device for this answer: sent twice, it counts once.
    key: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The duel that ended the final: from then on, the favourites are those it found. Undoing it takes that back.
    is_last: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
