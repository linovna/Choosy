from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser
from app.models.invite import Invite


class InviteAsk(Base):
    """
    A friend whom the sender of a link asked, inside the app, to rank its music. They answer as anyone with the link
    does: `InviteAnswer`.
    """

    __tablename__ = "invite_ask"
    __table_args__ = (Index("idx_invite_ask_user_id", "user_id"),)

    token: Mapped[str] = mapped_column(
        ForeignKey("invite.token", ondelete="CASCADE", name="fk_invite_ask_invite"), primary_key=True
    )
    # The friend.
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_invite_ask_user"), primary_key=True
    )
    asked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    # By the sender. The row stays: asking again brings it back without telling the friend a second time.
    taken_back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # By the friend. The sender never knows.
    put_away_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    invite: Mapped[Invite] = relationship()
    user: Mapped[AppUser] = relationship()
