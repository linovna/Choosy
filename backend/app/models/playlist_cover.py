from sqlalchemy import ForeignKey, LargeBinary, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PlaylistCover(Base):
    """The image someone sent for a playlist. The database deletes it along with the playlist."""

    __tablename__ = "playlist_cover"

    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_playlist_cover_playlist"), primary_key=True
    )
    # Random, and new for each image: the address cannot be guessed, and browsers can keep the image.
    token: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    content: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
