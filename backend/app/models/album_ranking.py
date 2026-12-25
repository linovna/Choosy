from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.db.base import Base


class AlbumRanking(Base):
    """The common ranking of an album that many people rank, as last computed: see `album_service`."""

    __tablename__ = "album_ranking"

    album_id: Mapped[int] = mapped_column(
        ForeignKey("album.album_id", ondelete="CASCADE", name="fk_album_ranking_album"), primary_key=True
    )
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    # Of each track that enough people ranked: its id, rating, doubt and score.
    tracks: Mapped[list[list[float]]] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=False)
