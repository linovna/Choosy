from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.app_user import AppUser
from app.models.invite import Invite


class InviteAnswer(Base):
    """
    Someone who agreed to compare with the sender of a link, and with the others who answer. Nothing of their ranking is
    copied here: the comparisons follow it.
    """

    __tablename__ = "invite_answer"
    __table_args__ = (Index("idx_invite_answer_user_id", "user_id"),)

    token: Mapped[str] = mapped_column(
        ForeignKey("invite.token", ondelete="CASCADE", name="fk_invite_answer_invite"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_invite_answer_user"), primary_key=True
    )
    # What a guest, who has no username, wants to be called. Also tells later who came by a link and stayed.
    name: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    # Once they saw how much they agree. The others know of them from then on.
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # By the sender.
    seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    invite: Mapped[Invite] = relationship()
    user: Mapped[AppUser] = relationship(lazy="joined", innerjoin=True)
