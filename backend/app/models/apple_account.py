from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class AppleAccount(Base):
    """An Apple account that opens an account here, for `apple_service`."""

    __tablename__ = "apple_account"
    __table_args__ = (Index("idx_apple_account_user_id", "user_id"),)

    # What Apple calls this person for our app only: it never changes, even when their address does.
    sub: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_apple_account_user"), nullable=False
    )
    # Only to tell Apple when the account is deleted. Null when the server has no Apple key.
    refresh_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
