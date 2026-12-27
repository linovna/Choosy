from datetime import date

from sqlalchemy import Date, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DaySong(Base):
    """The song of a day, the same for everyone. The days before stay, not to give it again: `day_song_service`."""

    __tablename__ = "day_song"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    # A song that is gone takes its day with it: another one is chosen.
    track_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_day_song_track"), nullable=False
    )
    album_id: Mapped[int] = mapped_column(
        ForeignKey("album.album_id", ondelete="CASCADE", name="fk_day_song_album"), nullable=False
    )
