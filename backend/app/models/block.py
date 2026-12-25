from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Block(Base):
    """Someone who no longer wants to see a person, nor be seen by them."""

    __tablename__ = "block"
    __table_args__ = (
        CheckConstraint("user_id <> blocked_id", name="chk_block_two_people"),
        Index("idx_block_blocked_id", "blocked_id"),
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_block_user"), primary_key=True
    )
    blocked_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_block_blocked"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
