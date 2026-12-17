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
from app.schemas.social import UserSummary
from app.services.compatibility_service import MIN_TRACKS, compare
from app.services.demo_service import clean_up, new_guest
from app.services.friend_service import FriendService
from app.services.playlist_service import PlaylistService, opened_by_link
from app.services.profile_service import ProfileService
from app.services.taste_service import InCommon, comparable_ratings


def duels_needed(nb_tracks: int) -> int:
    """
    Half a dose. Two people compare after one dose, which can be shorter than usual when some duels were skipped.
    """
    return max(1, math.ceil(min(nb_tracks, DUELS_BEFORE_PAUSE) / 2))


def _missing(playlist: Playlist) -> int:
    return max(0, duels_needed(playlist.nb_tracks) - playlist.nb_comparisons)


class InviteService:
    def link(self, db: Session, *, user: AppUser, playlist_id: int, befriends: bool) -> Invite:
        """Always the same one for a ranking and a choice: sending it again does not make another."""
        playlist = PlaylistService().get_owned_playlist(db, user_id=user.user_id, playlist_id=playlist_id)
        if missing := _missing(playlist):
            duels = "1 more duel" if missing == 1 else f"{missing} more duels"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Play {duels} first, so that there is something to compare",
            )
        same = select(Invite).where(Invite.playlist_id == playlist_id, Invite.befriends.is_(befriends))
        if invite := db.scalar(same):
            return invite
        db.add(Invite(token=secrets.token_urlsafe(9), playlist_id=playlist_id, befriends=befriends))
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
            sender=UserSummary.model_validate(playlist.owner),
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
        theirs = self.read(db, token=token).playlist
        relation = FriendService().relation(db, user.user_id, theirs.user_id)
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
        if _missing(theirs):  # they started over
            answer.waiting_for = "sender"
            return answer
        answer.waiting_for = "me"
        if _missing(mine):
            return answer
        source = (theirs.kind, theirs.deezer_id)
        # In a long playlist, most tracks have played a single duel by then: a first idea is better than no answer.
        for at_least in (COMPARABLE_FROM, 1):
            ratings = comparable_ratings(db, (mine.playlist_id, theirs.playlist_id), at_least=at_least)
            compatibility = compare(
                [(source, ratings[mine.playlist_id], ratings[theirs.playlist_id])],
                # A single has fewer tracks than that.
                min_tracks=max(2, min(MIN_TRACKS, mine.nb_tracks, theirs.nb_tracks)),
            )
            if compatibility:
                break
        else:
            return answer
        profiles = ProfileService()
        tops = profiles.top_tracks(db, [mine, theirs])
        answer.waiting_for = None
        answer.compatibility = profiles.describe(db, InCommon(compatibility, {source: mine}, {source: theirs}))
        answer.my_top, answer.their_top = tops[mine.playlist_id], tops[theirs.playlist_id]
        return answer

    def befriend(self, db: Session, *, user: AppUser, token: str) -> None:
        """Accepts the friendship that came with the link."""
        invite = self.read(db, token=token)
        if not invite.befriends:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This link doesn't offer a friendship")
        if invite.playlist.user_id == user.user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That's you")
        FriendService().befriend(db, user_id=user.user_id, other_id=invite.playlist.user_id)
