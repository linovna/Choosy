from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ToldNotice(Base):
    """A piece of news that someone was told on their phone, kept for a while by `push_service` so that few are."""

    __tablename__ = "told_notice"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_told_notice_user"), primary_key=True
    )
    # The news, then the notice that shows it with others of the same kind: `Notice`.
    key: Mapped[str] = mapped_column(Text, primary_key=True)
    thread: Mapped[str] = mapped_column(Text, nullable=False)
    told_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
