from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, SmallInteger, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Device(Base):
    """A phone that agreed to be told things, for `push_service`. It belongs to whoever is signed in there."""

    __tablename__ = "device"
    __table_args__ = (Index("idx_device_user_id", "user_id"),)

    # The address that Apple gave to the app on this phone.
    token: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_device_user"), nullable=False
    )
    # An app built to be tried, which Apple serves from another address than those of the store.
    is_test: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # Minutes its clock is ahead of UTC, for what must not ring at night. Null: an app that does not say it.
    utc_offset: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    # What its app speaks, for what is told there. Null: English, as for an app that does not say it.
    language: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
