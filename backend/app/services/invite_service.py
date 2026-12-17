"""Links that compare: whoever opens one ranks the same music, then sees how compatible they are with the sender."""

import math
import secrets

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.ranking import COMPARABLE_FROM, DUELS_BEFORE_PAUSE
from app.models.app_user import AppUser
from app.models.invite import Invite
from app.models.playlist import Playlist
from app.schemas.invites import InviteComparison, InvitePublic, InviteStarted
from app.schemas.profiles import PodiumTrack
from app.schemas.social import UserSummary
from app.services.compatibility_service import MIN_TRACKS, compare
from app.services.demo_service import clean_up, new_guest
from app.services.friend_service import FriendService
from app.services.playlist_service import PlaylistService, opened_by_link
from app.services.profile_service import PODIUM, ProfileService
from app.services.rating_service import TrackRating
from app.services.sharing_service import SharingService
from app.services.taste_service import InCommon, comparable_ratings


def duels_needed(nb_tracks: int) -> int:
    """
    Half a dose. Two people compare after one dose, which can be shorter than usual when some duels were skipped.
    """
    return max(1, math.ceil(min(nb_tracks, DUELS_BEFORE_PAUSE) / 2))


class Side:
    """
    The ranking of one of the two people. In a playlist ranked together, it comes from their own duels only: the mean
    is the taste of a group.
    """

    def __init__(self, db: Session, *, user_id: int, playlist: Playlist) -> None:
        self._db, self.playlist = db, playlist
        self._own = None
        nb_duels = playlist.nb_comparisons
        if playlist.nb_members:
            self._own = SharingService().ranking_of(
                db, user_id=user_id, playlist_id=playlist.playlist_id, member_id=user_id
            )
            # Each duel has two tracks. Those with a track hidden since do not help to compare.
            nb_duels = sum(t.matches_played for t in self._own) // 2
        self.missing = max(0, duels_needed(playlist.nb_tracks) - nb_duels)

    def ratings(self, *, at_least: int) -> dict[int, TrackRating]:
        if self._own is None:
            return comparable_ratings(self._db, [self.playlist.playlist_id], at_least=at_least)[
                self.playlist.playlist_id
            ]
        return {t.track_id: TrackRating(t.elo_rating, t.doubt) for t in self._own if t.matches_played >= at_least}

    def top(self) -> list[PodiumTrack]:
        if self._own is None:
            return ProfileService().top_tracks(self._db, [self.playlist])[self.playlist.playlist_id]
        return [PodiumTrack.model_validate(t.track) for t in self._own[:PODIUM]]


class InviteService:
    def link(self, db: Session, *, user: AppUser, playlist_id: int, befriends: bool) -> Invite:
        """Always the same one for a person, a ranking and a choice: sending it again does not make another."""
        playlist = PlaylistService().get_playlist(db, user_id=user.user_id, playlist_id=playlist_id)
        if missing := Side(db, user_id=user.user_id, playlist=playlist).missing:
            duels = "1 more duel" if missing == 1 else f"{missing} more duels"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Play {duels} first, so that there is something to compare",
            )
        same = select(Invite).where(
            Invite.playlist_id == playlist_id, Invite.user_id == user.user_id, Invite.befriends.is_(befriends)
        )
        if invite := db.scalar(same):
            return invite
        db.add(
            Invite(token=secrets.token_urlsafe(9), playlist_id=playlist_id, user_id=user.user_id, befriends=befriends)
        )
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # asked twice: the other request was faster
        return db.scalars(same).one()

    def read(self, db: Session, *, token: str) -> Invite:
        invite = db.scalar(select(Invite).join(Invite.playlist).where(Invite.token == token, opened_by_link(token)))
        if not invite:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="This link doesn't lead anywhere any more"
            )
        return invite

    def show(self, db: Session, *, token: str) -> InvitePublic:
        invite = self.read(db, token=token)
        playlist = invite.playlist
        return InvitePublic(
            sender=UserSummary.model_validate(invite.user),
            befriends=invite.befriends,
            kind=playlist.kind,
            title=playlist.title,
            artist=playlist.artist,
            picture_med=playlist.picture_med,
            picture_big=playlist.picture_big,
            nb_tracks=playlist.nb_tracks,
        )

    def start(self, db: Session, *, user: AppUser, token: str) -> InviteStarted:
        source = self.read(db, token=token).playlist
        return InviteStarted(
            playlist_id=PlaylistService().same_for(db, source=source, user_id=user.user_id).playlist_id
        )

    def start_as_guest(self, db: Session, *, token: str) -> InviteStarted:
        """Even without the demo: a guest who was invited comes for this music only."""
        self.read(db, token=token)
        clean_up(db)
        source = self.read(db, token=token).playlist
        user, access_token = new_guest(db)
        playlist = PlaylistService().same_for(db, source=source, user_id=user.user_id)
        return InviteStarted(playlist_id=playlist.playlist_id, access_token=access_token)

    def compare(self, db: Session, *, user: AppUser, token: str) -> InviteComparison:
        invite = self.read(db, token=token)
        theirs = invite.playlist
        relation = FriendService().relation(db, user.user_id, invite.user_id)
        column = Playlist.album_id if theirs.album_id is not None else Playlist.deezer_playlist_id
        mine = db.scalar(select(Playlist).where(Playlist.user_id == user.user_id, column == theirs.deezer_id))
        answer = InviteComparison(
            is_sender=relation == "self",
            relation=relation,
            playlist_id=mine.playlist_id if mine else None,
            waiting_for=None,
        )
        if answer.is_sender or not mine:
            return answer
        their_side = Side(db, user_id=invite.user_id, playlist=theirs)
        if their_side.missing:  # they started over
            answer.waiting_for = "sender"
            return answer
        answer.waiting_for = "me"
        my_side = Side(db, user_id=user.user_id, playlist=mine)
        if my_side.missing:
            return answer
        source = (theirs.kind, theirs.deezer_id)
        # In a long playlist, most tracks have played a single duel by then: a first idea is better than no answer.
        for at_least in (COMPARABLE_FROM, 1):
            compatibility = compare(
                [(source, my_side.ratings(at_least=at_least), their_side.ratings(at_least=at_least))],
                # A single has fewer tracks than that.
                min_tracks=max(2, min(MIN_TRACKS, mine.nb_tracks, theirs.nb_tracks)),
            )
            if compatibility:
                break
        else:
            return answer
        answer.waiting_for = None
        answer.compatibility = ProfileService().describe(db, InCommon(compatibility, {source: mine}, {source: theirs}))
        answer.my_top, answer.their_top = my_side.top(), their_side.top()
        return answer

    def befriend(self, db: Session, *, user: AppUser, token: str) -> None:
        """Accepts the friendship that came with the link."""
        invite = self.read(db, token=token)
        if not invite.befriends:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This link doesn't offer a friendship")
        if invite.user_id == user.user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That's you")
        FriendService().befriend(db, user_id=user.user_id, other_id=invite.user_id)
