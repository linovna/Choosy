"""What nobody uses any more: expired guests, the tracks and albums left without a ranking, old totals."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import ColumnElement, and_, delete, or_, select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.activity import Origin
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.featured import Featured
from app.models.final_comparison import FinalComparison
from app.models.group import GroupMember, GroupProposal
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.services.activity_service import today
from app.services.rate_limit_service import RateLimitService
from app.services.user_service import delete_users

logger = logging.getLogger(__name__)

# A visitor waits for this work: a little at a time, and what is left goes with the next visitors.
GUESTS_AT_ONCE = 50
ALBUMS_AT_ONCE = 20
TRACKS_AT_ONCE = 500
CATALOG_INTERVAL_SECONDS = 60 * 60
# Since it was last taken from Deezer: no album is asked for more than once a week because of the cleanup. This also
# protects an album that was just imported, until the ranking that asked for it is saved.
ALBUM_KEPT = timedelta(days=7)
# As the page about privacy says: frontend/src/pages/privacy.tsx.
ORIGINS_KEPT = timedelta(days=365)


def _unused_track() -> ColumnElement[bool]:
    return and_(
        ~select(PlaylistTrack.track_id).where(PlaylistTrack.track_id == Track.track_id).exists(),
        # The duels of a ranking are between its own tracks: those above say it.
        *(
            ~select(FinalComparison.comparison_id).where(side == Track.track_id).exists()
            for side in (FinalComparison.track_a_id, FinalComparison.track_b_id)
        ),
    )


def _unused_album() -> ColumnElement[bool]:
    ranked = select(Playlist.playlist_id).where(Playlist.album_id == Album.album_id).exists()
    # Someone may rank it any time.
    proposed = select(GroupProposal.group_id).where(
        GroupProposal.kind == "album", GroupProposal.deezer_id == Album.album_id
    )
    # Those of Home, until a week after. The next ones, just imported, are too recent to go.
    featured = select(Featured.day).where(Featured.album_id == Album.album_id, Featured.day >= today() - ALBUM_KEPT)
    return ~ranked & ~proposed.exists() & ~featured.exists()


class CleanupService:
    """
    There is no scheduler: the arrival of a guest is the occasion. Never raises, since the visitor did not ask for it.

    Deleting a track would take its duels and its ratings along. So the rows are locked first, which keeps anyone from
    linking anything to them, and looked at again by a second statement, which sees all that was saved before the lock.
    A single statement would judge them on what it saw before it waited.
    """

    def run(self, db: Session, *, guest_ttl: timedelta, invited_ttl: timedelta, phone_ttl: timedelta) -> None:
        try:
            now = datetime.now(UTC)
            self._delete_guests(
                db, created_before=now - guest_ttl, invited_before=now - invited_ttl, seen_before=now - phone_ttl
            )
            if RateLimitService().is_due(db, key="cleanup", seconds=CATALOG_INTERVAL_SECONDS):
                self._delete_albums(db)
                self._delete_tracks(db)
                db.execute(delete(Origin).where(Origin.day < today() - ORIGINS_KEPT))
                db.commit()
        except DBAPIError:
            db.rollback()
            logger.warning("The cleanup gave up; the next one will go on", exc_info=True)

    @staticmethod
    def _delete_guests(
        db: Session, *, created_before: datetime, invited_before: datetime, seen_before: datetime
    ) -> None:
        # Locked: a guest who is becoming an account right now keeps everything.
        guest_ids = db.scalars(
            select(AppUser.user_id)
            .where(
                AppUser.is_guest,
                AppUser.created_at < created_before,
                or_(AppUser.last_login_at.is_(None), AppUser.last_login_at < seen_before),
                or_(
                    AppUser.created_at < invited_before,
                    and_(
                        ~select(InviteAnswer.token).where(InviteAnswer.user_id == AppUser.user_id).exists(),
                        ~select(GroupMember.group_id)
                        .where(GroupMember.user_id == AppUser.user_id, GroupMember.removed_at.is_(None))
                        .exists(),
                    ),
                ),
            )
            .limit(GUESTS_AT_ONCE)
            .with_for_update(skip_locked=True)
        ).all()
        if guest_ids:
            delete_users(db, guest_ids)
        db.commit()

    @staticmethod
    def _delete_albums(db: Session) -> None:
        """Their tracks stay, without an album: they go in their turn if no playlist has them either."""
        _limit_the_wait(db)
        album_ids = db.scalars(
            select(Album.album_id)
            .where(
                _unused_album(),
                Album.synced_at < datetime.now(UTC) - ALBUM_KEPT,
                # The next guest needs them.
                Album.album_id.not_in(get_settings().demo_album_ids),
            )
            .limit(ALBUMS_AT_ONCE)
            .with_for_update(skip_locked=True)
        ).all()
        if album_ids:
            db.execute(
                delete(Album).where(Album.album_id.in_(album_ids), _unused_album()),
                execution_options={"synchronize_session": False},
            )
        db.commit()

    @staticmethod
    def _delete_tracks(db: Session) -> None:
        """Not those of an album we keep: its list must stay whole."""
        _limit_the_wait(db)
        track_ids = db.scalars(
            select(Track.track_id)
            .where(Track.album_id.is_(None), _unused_track())
            .limit(TRACKS_AT_ONCE)
            .with_for_update(skip_locked=True)
        ).all()
        if track_ids:
            db.execute(
                delete(Track).where(Track.track_id.in_(track_ids), _unused_track()),
                execution_options={"synchronize_session": False},
            )
        db.commit()


def _limit_the_wait(db: Session) -> None:
    """
    If an import holds a row, it is this transaction that gives up, long before the database calls it a deadlock. Nor
    does a visitor wait for a statement that has become slow: deleting a track looks for it in every table that can
    name it, quickly thanks to their indexes only.
    """
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("SET LOCAL lock_timeout = '200ms'"))
        db.execute(text("SET LOCAL statement_timeout = '1s'"))
