from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, Integer, Text
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class PlaylistTrack(Base):
    """A song in someone's ranking: its rating there, and how unsure that rating is."""

    __tablename__ = "playlist_track"
    __table_args__ = (
        CheckConstraint("wins + losses + draws = matches_played", name="chk_playlist_track_match_counts"),
        CheckConstraint("hidden IN ('gone', 'removed')", name="chk_playlist_track_hidden"),
        # None on the rating: every duel changes it, and would have to rewrite all the indexes of the row.
        Index("idx_playlist_track_track_id", "track_id"),
    )

    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_playlist_track_playlist"),
        primary_key=True,
    )
    track_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_playlist_track_track"),
        primary_key=True,
    )
    # Place on Deezer, from 1: the order of the tracks whose ratings are equal, hence of all of them at first.
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    elo_rating: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="800")
    # Standard deviation of the rating, in points.
    doubt: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="300")
    # Both at the start of the period (see `Playlist.period_started_at`). Null during the first one.
    start_rating: Mapped[float | None] = mapped_column(DOUBLE_PRECISION, nullable=True)
    start_doubt: Mapped[float | None] = mapped_column(DOUBLE_PRECISION, nullable=True)
    matches_played: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    wins: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    losses: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    draws: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Null for a track in the ranking. "gone": it left the Deezer playlist. "removed": the owner
    # took it out here. An update brings both back, with their rating, if they are in the Deezer playlist.
    hidden: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Its number until Deezer gave it another one: a phone may still send an answer with it. See `recording_service`.
    former_track_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    playlist = relationship("Playlist", back_populates="playlist_tracks")
    track = relationship("Track", back_populates="playlist_tracks")


# Best rating first, then the order of Deezer.
RANKING_ORDER = (PlaylistTrack.elo_rating.desc(), PlaylistTrack.position, PlaylistTrack.track_id)
