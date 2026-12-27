from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PutAway(Base):
    """A music or a person that someone no longer wants to be suggested."""

    __tablename__ = "put_away"
    __table_args__ = (CheckConstraint("kind IN ('album', 'playlist', 'person')", name="chk_put_away_kind"),)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_put_away_user"), primary_key=True
    )
    kind: Mapped[str] = mapped_column(Text, primary_key=True)
    # On Deezer for a music, which may not be known here; ours for a person.
    target_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    # The friend one no longer wants to ask to rank it. 0: it was offered to oneself.
    friend_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
