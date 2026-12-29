"""The tastes as vectors (docs/ranking/vectors.md). All of it is computed from the rankings, and can be at any time."""

from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import DateTime, Float, ForeignKey, Identity, Index, Integer, LargeBinary, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.db.base import Base

# As in `taste_model.DIMENSIONS`, which a test checks: changing it takes a migration.
DIMENSIONS = 32


class TasteSpace(Base):
    """What was learned the last time, the only one kept. Vectors of two spaces cannot be compared: when a space is
    replaced, all its vectors go with it."""

    __tablename__ = "taste_space"

    space_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    learned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    nb_people: Mapped[int] = mapped_column(Integer, nullable=False)
    # Two small square tables of 4-byte numbers, to place someone without learning again: `taste_model.place`.
    overlap: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    shape: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    # From which closeness two people share a taste.
    close_from: Mapped[float] = mapped_column(Float, nullable=False)
    # The company of everyone, as 101 steps from the rarest taste to the most common one.
    company: Mapped[list[float]] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=False)
    # Artists written on the map, where those who rank them are: name, x, y.
    landmarks: Mapped[list[dict]] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=False)


class TasteTrack(Base):
    """The place of a song on the map of tastes."""

    __tablename__ = "taste_track"
    __table_args__ = (Index("idx_taste_track_space_id", "space_id"),)

    track_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_taste_track_track"), primary_key=True
    )
    space_id: Mapped[int] = mapped_column(
        ForeignKey("taste_space.space_id", ondelete="CASCADE", name="fk_taste_track_space"), nullable=False
    )
    taste: Mapped[list[float]] = mapped_column(Vector(DIMENSIONS), nullable=False)


class TastePerson(Base):
    """The place of someone on the map of tastes. Only what they show to everyone is in it: someone who closes their
    profile or hides a ranking leaves at once."""

    __tablename__ = "taste_person"
    __table_args__ = (
        Index("idx_taste_person_space_id", "space_id"),
        Index("idx_taste_person_number", "number"),
        # The closest people without reading everyone. The product, since all the vectors have the same length.
        Index(
            "idx_taste_person_taste",
            "taste",
            postgresql_using="hnsw",
            postgresql_ops={"taste": "vector_ip_ops"},
        ),
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_taste_person_user"), primary_key=True
    )
    space_id: Mapped[int] = mapped_column(
        ForeignKey("taste_space.space_id", ondelete="CASCADE", name="fk_taste_person_space"), nullable=False
    )
    taste: Mapped[list[float]] = mapped_column(Vector(DIMENSIONS), nullable=False)
    x: Mapped[float] = mapped_column(Float, nullable=False)
    y: Mapped[float] = mapped_column(Float, nullable=False)
    # In an order drawn by lot: the first ones are a fair sample of everyone, read without reading everyone.
    number: Mapped[int] = mapped_column(Integer, nullable=False)
