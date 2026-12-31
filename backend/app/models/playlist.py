from datetime import date, datetime
from typing import TYPE_CHECKING, Literal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import DOUBLE_PRECISION
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.album import Album
from app.models.deezer_playlist import DeezerPlaylist

if TYPE_CHECKING:
    from app.models.app_user import AppUser
    from app.models.comparison import Comparison
    from app.models.playlist_track import PlaylistTrack


class Playlist(Base):
    """Someone's ranking of an album or of a Deezer playlist."""

    __tablename__ = "playlist"
    __table_args__ = (
        UniqueConstraint("user_id", "deezer_playlist_id", name="uq_playlist_user_deezer"),
        UniqueConstraint("user_id", "album_id", name="uq_playlist_user_album"),
        Index("idx_playlist_album_id", "album_id"),
        # Who counts on an album, read without opening the rankings.
        Index("idx_playlist_counted", "album_id", "user_id", postgresql_where=text("is_counted")),
        Index(
            "idx_playlist_counted_deezer",
            "deezer_playlist_id",
            postgresql_where=text("is_counted AND deezer_playlist_id IS NOT NULL"),
        ),
        # It ranks either an album or a Deezer playlist. An album has its own title.
        CheckConstraint("(album_id IS NULL) = (deezer_playlist_id IS NOT NULL)", name="chk_playlist_source"),
        CheckConstraint("(album_id IS NULL) = (title IS NOT NULL)", name="chk_playlist_title"),
    )

    playlist_id: Mapped[int] = mapped_column(Integer, Identity(always=False), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_playlist_user"), nullable=False
    )
    album_id: Mapped[int | None] = mapped_column(ForeignKey("album.album_id", name="fk_playlist_album"), nullable=True)
    deezer_playlist_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    # Title and pictures of a Deezer playlist; those of an album are in `album`. The owner can change the title.
    own_title: Mapped[str | None] = mapped_column("title", Text, nullable=True)
    # Who made it on Deezer. Null for an album, which has an artist.
    creator: Mapped[str | None] = mapped_column(Text, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    nb_tracks: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False)
    own_picture_med: Mapped[str | None] = mapped_column("picture_med", Text, nullable=True)
    own_picture_big: Mapped[str | None] = mapped_column("picture_big", Text, nullable=True)
    # Chosen by the owner over the pictures: another image of Deezer, or the address of the one in `playlist_cover`.
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Left out of the profile: only its owner can open it.
    is_hidden: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    # Put aside by its owner: still there, but nothing suggests it, and it is neither in the mix nor in the final.
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())
    # The skin of its record, chosen by the owner among those they earned; without one, the skin they wear.
    record_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The one it has when its owner wears "One of each", kept so that it stays the same: `core.skins.one_of_each`.
    mixed_skin: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    # Last time the tracks were taken from Deezer, even if nothing had changed.
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )

    # Figures of its tracks, which `figures_service` keeps right: a page about everyone could not count them again.
    # The duels, without those skipped.
    nb_comparisons: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Matchmaking brings all tracks forward together, so the count of settled tracks stays at zero for a long
    # time on a big playlist. The share of placement matches played moves with every duel.
    placement_progress: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0")
    # Rounds completed: the duels that even the track which played least has behind it. It gives the records.
    nb_rounds: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # How far it is from its last record to the next: `core.ranking.record_progress`.
    record_progress: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0")
    # Whether it counts for everyone, in the number of people and the common ratings: `figures_service.should_count`.
    is_counted: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false())

    # Duels since all the ratings were last computed.
    since_refit: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # How far apart the ratings are expected to be, in points. Computed with them.
    spread: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="300")
    # How its owner answers, computed from their duels: what "much better" and "can't choose" mean for them, in points,
    # and how much an answer given again to the same pair is a mere repeat, from 0 to 1.
    strong_gap: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="400")
    draw_gap: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0")
    repeat: Mapped[float] = mapped_column(DOUBLE_PRECISION, nullable=False, server_default="0.5")
    # The ratings are computed from the duels of the current period. Those before are kept, but put away: their last
    # one is `put_away_up_to`. Null until the first duel.
    period_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    put_away_up_to: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    user: Mapped["AppUser"] = relationship("AppUser", back_populates="playlists", lazy="joined", innerjoin=True)
    album: Mapped[Album | None] = relationship(lazy="joined")
    # Without a foreign key: it only has a row once someone counts.
    on_deezer: Mapped[DeezerPlaylist | None] = relationship(
        lazy="joined",
        viewonly=True,
        primaryjoin="foreign(Playlist.deezer_playlist_id) == DeezerPlaylist.deezer_playlist_id",
    )
    playlist_tracks: Mapped[list["PlaylistTrack"]] = relationship(
        "PlaylistTrack", back_populates="playlist", cascade="all, delete-orphan", passive_deletes=True
    )
    comparisons: Mapped[list["Comparison"]] = relationship(
        "Comparison", back_populates="playlist", cascade="all, delete-orphan", passive_deletes=True
    )

    @property
    def owner(self) -> "AppUser":
        return self.user

    @property
    def kind(self) -> Literal["album", "playlist"]:
        return "album" if self.album_id is not None else "playlist"

    @property
    def deezer_id(self) -> int:
        """Of the album or of the playlist: means nothing without the kind."""
        return self.album_id if self.album_id is not None else self.deezer_playlist_id

    @property
    def title(self) -> str:
        return self.album.title if self.album else self.own_title

    @property
    def nb_people(self) -> int:
        """Whose ranking of this music counts for everyone."""
        shared = self.album or self.on_deezer
        return shared.nb_people if shared else 0

    @property
    def artist(self) -> str | None:
        return self.album.artist if self.album else None

    @property
    def release_date(self) -> date | None:
        return self.album.release_date if self.album else None

    @property
    def picture_med(self) -> str | None:
        return self.album.cover_med if self.album else self.cover_url or self.own_picture_med

    @property
    def picture_big(self) -> str | None:
        return self.album.cover_big if self.album else self.cover_url or self.own_picture_big
