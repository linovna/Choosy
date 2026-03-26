from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, desc
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class PlaylistTrack(Base):
    __tablename__ = "playlist_track"
    __table_args__ = (
        CheckConstraint("elo_rating >= 0", name="chk_playlist_track_elo_nonnegative"),
        CheckConstraint("wins + losses + draws = matches_played", name="chk_playlist_track_match_counts"),
        Index("idx_playlist_track_playlist_id", "playlist_id"),
        Index("idx_playlist_track_track_id", "track_id"),
        Index("idx_playlist_track_playlist_elo", "playlist_id", desc("elo_rating")),
    )

    playlist_id: Mapped[int] = mapped_column(
        ForeignKey("playlist.playlist_id", ondelete="CASCADE", name="fk_playlist_track_playlist"),
        primary_key=True,
    )
    track_id: Mapped[int] = mapped_column(
        ForeignKey("track.track_id", ondelete="CASCADE", name="fk_playlist_track_track"),
        primary_key=True,
    )
    elo_rating: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="800")
    matches_played: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    wins: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    losses: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    draws: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    playlist = relationship("Playlist", back_populates="playlist_tracks")
    track = relationship("Track", back_populates="playlist_tracks")

