"""Keeping someone away, and telling us about them. The rules are in docs/social-rules.md."""

from fastapi import HTTPException, status
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.models.block import Block
from app.models.friendship import Friendship
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_member import PlaylistMember
from app.models.report import Report
from app.schemas.safety import ReportReason
from app.schemas.social import UserSummary
from app.services import figures_service
from app.services.friend_service import blocked_with, forget_asks
from app.services.playlist_service import PlaylistService


class SafetyService:
    def blocked(self, db: Session, *, user_id: int) -> list[UserSummary]:
        """Those this person blocked, the latest first. Never who blocked them."""
        people = db.scalars(
            select(AppUser)
            .join(Block, Block.blocked_id == AppUser.user_id)
            .where(Block.user_id == user_id)
            .order_by(Block.created_at.desc(), AppUser.user_id)
        )
        return [UserSummary.model_validate(p) for p in people]

    def block(self, db: Session, *, user_id: int, code: str) -> None:
        """From now on, neither finds the other (`blocked_with`), and what they had together ends."""
        other_id = self._other(db, user_id=user_id, code=code)
        db.add(Block(user_id=user_id, blocked_id=other_id))
        low, high = sorted((user_id, other_id))
        db.execute(delete(Friendship).where(Friendship.user_low_id == low, Friendship.user_high_id == high))
        self._stop_sharing(db, user_id, other_id)
        forget_asks(db, user_id, other_id)
        # Each answered the links of the other: they no longer compare.
        for sender_id, answered_by in ((user_id, other_id), (other_id, user_id)):
            links = select(Invite.token).where(Invite.user_id == sender_id)
            db.execute(delete(InviteAnswer).where(InviteAnswer.user_id == answered_by, InviteAnswer.token.in_(links)))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # pressed twice

    def unblock(self, db: Session, *, user_id: int, other_id: int) -> None:
        """They can find each other again. Nothing of what ended comes back."""
        db.execute(delete(Block).where(Block.user_id == user_id, Block.blocked_id == other_id))
        db.commit()

    def report(self, db: Session, *, user_id: int, code: str, reason: ReportReason, details: str | None) -> None:
        """For `moderation_service`. Saying it again replaces what was said before."""
        other_id = self._other(db, user_id=user_id, code=code)
        report = db.get(Report, (user_id, other_id)) or Report(reporter_id=user_id, reported_id=other_id)
        report.reason, report.details = reason, details
        db.add(report)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # pressed twice

    @staticmethod
    def _other(db: Session, *, user_id: int, code: str) -> int:
        other_id = db.scalar(
            select(AppUser.user_id).where(
                AppUser.code == code,
                AppUser.is_active,
                AppUser.is_guest.is_(False),
                AppUser.user_id.not_in(blocked_with(user_id)),
            )
        )
        if other_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This person is no longer on Choosy")
        if other_id == user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That's you")
        return other_id

    @staticmethod
    def _stop_sharing(db: Session, user_id: int, other_id: int) -> None:
        """Each leaves the playlists of the other. Not those of someone else, which are not theirs to break."""
        shared = db.scalars(
            select(PlaylistMember)
            .join(Playlist, Playlist.playlist_id == PlaylistMember.playlist_id)
            .where(
                or_(
                    and_(Playlist.user_id == user_id, PlaylistMember.user_id == other_id),
                    and_(Playlist.user_id == other_id, PlaylistMember.user_id == user_id),
                )
            )
            .order_by(PlaylistMember.playlist_id)
        ).all()
        for member in shared:
            PlaylistService.lock(db, member.playlist_id)
            db.delete(member)
        if shared:
            figures_service.recount(db, Playlist.playlist_id.in_([m.playlist_id for m in shared]))
