from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Text, false, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserSkin(Base):
    """A skin someone earned. It stays theirs even when what earned it is gone, such as a deleted ranking."""

    __tablename__ = "user_skin"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_user_skin_user"), primary_key=True
    )
    # Its name in `core/skins.py`.
    skin: Mapped[str] = mapped_column(Text, primary_key=True)
    # Whether its owner has opened the collection since.
    is_seen: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    earned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
