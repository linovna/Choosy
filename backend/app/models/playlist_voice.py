from sqlalchemy import ForeignKey, Identity, Integer, UniqueConstraint
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PlaylistVoice(Base):
    """Someone who has played duels in a playlist, owner or not: each counts as one voice in its ratings.

    It stays after the person leaves, or deletes their account, like their duels.
    """

    __tablename__ = "playlist_voice"
    __table_args__ = (UniqueConstraint("playlist_id", "user_id", name="uq_playlist_voice_user"),)

    voice_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_playlist_voice_playlist"), nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="SET NULL", name="fk_playlist_voice_user"), nullable=True
    )
    # What "much better" and "can't choose" mean for this person, in points. Computed from their answers.
    strong_gap: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="400")
    draw_gap: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0")
    # How much an answer given again to the same pair is a mere repeat, from 0 to 1. Computed too.
    repeat: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0.5")
