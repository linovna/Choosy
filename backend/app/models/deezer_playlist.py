from sqlalchemy import BigInteger, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DeezerPlaylist(Base):
    """A playlist of Deezer, for what is true of it whoever ranks it. Everyone has their own copy of the rest, in
    `playlist`. There is a row once someone's ranking has counted."""

    __tablename__ = "deezer_playlist"

    deezer_playlist_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=False)
    # The rankings that count for everyone, one per person: kept by `figures_service`.
    nb_people: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
