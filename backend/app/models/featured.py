from datetime import date

from sqlalchemy import BigInteger, Boolean, Date, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Featured(Base):
    """What Home shows to everyone: an album each week, from its Monday, and a song each day. Those that were shown
    stay, so as not to come back too soon; one to come is there only once an administrator
    planned it, or had others drawn.
    """

    __tablename__ = "featured"
    __table_args__ = (Index("idx_featured_day", text("day DESC")),)

    # "album" or "track".
    kind: Mapped[str] = mapped_column(String(8), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # On Deezer. Without foreign keys: nobody may have ranked it here yet, and the catalog forgets what nobody ranks.
    deezer_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    artist: Mapped[str] = mapped_column(Text, nullable=False)
    # Of a song, the album that it leads to; of an album, itself.
    album_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    album: Mapped[str] = mapped_column(Text, nullable=False)
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # By an administrator, rather than drawn.
    is_planned: Mapped[bool] = mapped_column(Boolean, nullable=False)
