from dataclasses import dataclass

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_member import PlaylistMember
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.social import PlaylistMemberPublic, UserSummary
from app.services import figures_service
from app.services.friend_service import FriendService
from app.services.matchup_service import ANSWERS, SKIPPED, UNDO_SWEEPS
from app.services.playlist_service import PlaylistService
from app.services.rating_service import Ranking, Tally, TrackRating, refit


@dataclass
class PersonalTrack:
    """A track as one person ranks it, with the columns of ``PlaylistTrack`` that a ranking shows."""

    track: Track
    track_id: int
    position: int
    elo_rating: float
    doubt: float
    matches_played: int = 0
    wins: int = 0
    losses: int = 0
    draws: int = 0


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

    def ranking_of(self, db: Session, *, user_id: int, playlist_id: int, member_id: int) -> list[PersonalTrack]:
        """
        What one of the people who rank a playlist would have if they were alone, best track first.

        From all their duels in it, those put away included: the starting points of a period are those of the group.
        Nothing is stored: their duels are few, and rarely looked at.
        """
        playlist = PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        if member_id != playlist.user_id and not db.get(PlaylistMember, (playlist_id, member_id)):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not a member of this playlist")
        key = Comparison.track_a_id, Comparison.track_b_id, Comparison.result
        tallies = [
            Tally(member_id, a_id, b_id, ANSWERS[result], count)
            for a_id, b_id, result, count in db.execute(
                select(*key, func.count())
                .where(
                    Comparison.playlist_id == playlist_id,
                    Comparison.user_id == member_id,
                    Comparison.result != SKIPPED,
                )
                .group_by(*key)
                .order_by(*key)
            )
        ]
        pts = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id)
            .options(joinedload(PlaylistTrack.track))
            .order_by(PlaylistTrack.position, PlaylistTrack.track_id)
        ).all()
        # Hidden tracks too: their duels still teach something about the others.
        ranking = Ranking(tracks={pt.track_id: TrackRating() for pt in pts})
        refit(ranking, tallies, sweeps=UNDO_SWEEPS)

        rows = {
            pt.track_id: PersonalTrack(
                track=pt.track,
                track_id=pt.track_id,
                position=pt.position,
                elo_rating=ranking.tracks[pt.track_id].rating,
                doubt=ranking.tracks[pt.track_id].doubt,
            )
            for pt in pts
        }
        for t in tallies:
            for track_id, answer in ((t.first, t.answer), (t.second, -t.answer)):
                row = rows[track_id]
                row.matches_played += t.count
                row.wins += t.count * (answer > 0)
                row.losses += t.count * (answer < 0)
                row.draws += t.count * (answer == 0)
        return sorted((rows[pt.track_id] for pt in pts if pt.hidden is None), key=lambda row: -row.elo_rating)

    def add_member(self, db: Session, *, user_id: int, playlist_id: int, member_id: int) -> None:
        PlaylistService().get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        if not FriendService().are_friends(db, user_id, member_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only add your friends")
        PlaylistService.lock(db, playlist_id)
        db.add(PlaylistMember(playlist_id=playlist_id, user_id=member_id))
        try:
            # Ranked together, it is no longer the taste of one person.
            figures_service.recount(db, Playlist.playlist_id == playlist_id)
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
        PlaylistService.lock(db, playlist_id)
        db.delete(member)
        figures_service.recount(db, Playlist.playlist_id == playlist_id)
        db.commit()
