"""What someone no longer wants to be suggested. The rules are in docs/social-rules.md."""

from datetime import UTC, datetime

from sqlalchemy import ColumnElement, Select, and_, delete, exists, or_, select, tuple_, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.models.playlist import Playlist
from app.models.put_away import PutAway
from app.schemas.put_away import PutAwayKind

# Beyond, the oldest come back: nobody remembers them, and refusing the next one would make no sense to anyone.
MOST_KEPT = 500


def put_away(user_id: int, kind: PutAwayKind) -> Select[tuple[int]]:
    """Ids of what was offered to someone and that they put away, to use in an IN clause."""
    return select(PutAway.target_id).where(PutAway.user_id == user_id, PutAway.kind == kind, PutAway.friend_id == 0)


def not_put_away(user_id: int) -> ColumnElement[bool]:
    """The rankings of music that someone did not put away, or that they rank by now."""
    mine = aliased(Playlist)
    is_mine = exists().where(
        mine.user_id == user_id,
        or_(mine.album_id == Playlist.album_id, mine.deezer_playlist_id == Playlist.deezer_playlist_id),
    )
    is_kept = and_(
        or_(Playlist.album_id.is_(None), Playlist.album_id.not_in(put_away(user_id, "album"))),
        or_(Playlist.deezer_playlist_id.is_(None), Playlist.deezer_playlist_id.not_in(put_away(user_id, "playlist"))),
    )
    return or_(is_kept, is_mine)


class PutAwayService:
    def list_all(self, db: Session, *, user_id: int) -> list[PutAway]:
        """The latest first."""
        return list(db.scalars(self._latest(user_id)))

    def add(self, db: Session, *, user_id: int, kind: PutAwayKind, target_id: int, friend_id: int) -> None:
        now = datetime.now(UTC)
        db.merge(PutAway(user_id=user_id, kind=kind, target_id=target_id, friend_id=friend_id, created_at=now))
        try:
            db.flush()
            self._trim(db, user_id=user_id)
            db.commit()
        except IntegrityError:
            db.rollback()  # pressed twice

    def remove(self, db: Session, *, user_id: int, kind: PutAwayKind, target_id: int, friend_id: int) -> None:
        """Harmless when it is not there."""
        db.execute(
            delete(PutAway).where(
                PutAway.user_id == user_id,
                PutAway.kind == kind,
                PutAway.target_id == target_id,
                PutAway.friend_id == friend_id,
            )
        )
        db.commit()

    def give(self, db: Session, *, guest_id: int, user_id: int) -> None:
        """What a guest put away goes to their account. The caller commits."""
        known = select(PutAway.kind, PutAway.target_id, PutAway.friend_id).where(PutAway.user_id == user_id)
        what = tuple_(PutAway.kind, PutAway.target_id, PutAway.friend_id)
        db.execute(
            update(PutAway).where(PutAway.user_id == guest_id, what.not_in(known)).values(user_id=user_id),
            execution_options={"synchronize_session": False},
        )
        self._trim(db, user_id=user_id)

    def _trim(self, db: Session, *, user_id: int) -> None:
        for old in db.scalars(self._latest(user_id).offset(MOST_KEPT)):
            db.delete(old)

    @staticmethod
    def _latest(user_id: int) -> Select[tuple[PutAway]]:
        return (
            select(PutAway)
            .where(PutAway.user_id == user_id)
            .order_by(PutAway.created_at.desc(), PutAway.kind, PutAway.target_id, PutAway.friend_id)
        )
