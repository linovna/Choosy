from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.comparison import Comparison
from app.models.playlist_member import PlaylistMember
from app.schemas.social import PlaylistMemberPublic, UserSummary
from app.services.friend_service import FriendService
from app.services.playlist_service import PlaylistService


class SharingService:
    """Who ranks a playlist: its owner, and the friends they added."""

    def list_members(self, db: Session, *, user_id: int, playlist_id: int) -> list[PlaylistMemberPublic]:
        """The owner first, then the members in the order they joined."""
        playlist = PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        duels = dict(
            db.execute(
                select(Comparison.user_id, func.count())
                .where(Comparison.playlist_id == playlist_id, Comparison.result != "S")
                .group_by(Comparison.user_id)
            ).all()
        )
        members = db.scalars(
            select(PlaylistMember)
            .where(PlaylistMember.playlist_id == playlist_id)
            .options(joinedload(PlaylistMember.user))
            .order_by(PlaylistMember.joined_at, PlaylistMember.user_id)
        )
        return [
            PlaylistMemberPublic(
                **UserSummary.model_validate(user).model_dump(),
                is_owner=user.user_id == playlist.user_id,
                nb_comparisons=duels.get(user.user_id, 0),
            )
            for user in (playlist.user, *(m.user for m in members))
        ]

    def add_member(self, db: Session, *, user_id: int, playlist_id: int, member_id: int) -> None:
        PlaylistService().get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        if not FriendService().are_friends(db, user_id, member_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only add your friends")
        db.add(PlaylistMember(playlist_id=playlist_id, user_id=member_id))
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already in this playlist") from exc

    def remove_member(self, db: Session, *, user_id: int, playlist_id: int, member_id: int) -> None:
        """The owner takes someone out, or a member leaves. Their duels stay."""
        if member_id == user_id:
            PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        else:
            PlaylistService().get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        member = db.get(PlaylistMember, (playlist_id, member_id))
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not a member of this playlist")
        db.delete(member)
        db.commit()
