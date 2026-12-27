"""Asking a friend, inside the app, to rank an album or a playlist. It goes by the link of the sender: what the friend
does with it, and what both then see, is in `invite_service`. The rules: docs/social-rules.md."""

from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased, contains_eager

from app.core.language import Said
from app.core.ranking import PODIUM_FROM
from app.models.app_user import AppUser
from app.models.device import Device
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.invite_ask import InviteAsk
from app.models.playlist import Playlist
from app.schemas.invites import AskReceived, AskSent, InviteAsks
from app.schemas.social import UserSummary
from app.services.access import opened_by_link, ranked_by_friends
from app.services.friend_service import FriendService, friends_of
from app.services.invite_service import InviteService, Side
from app.services.playlist_service import PlaylistService, same_music
from app.services.push_service import Tell, asked_to_rank, ranked_too, tell_nobody

# Asks without an answer that one person may have around, and those for the same friend.
MOST_OPEN = 20
MOST_FOR_ONE = 3
# What a page shows of them.
MOST_SHOWN = 10


def _answered() -> ColumnElement[bool]:
    """Whether the friend answered this sender about this ranking, by any of their links."""
    other = aliased(Invite)
    return (
        select(InviteAnswer.token)
        .join(other, other.token == InviteAnswer.token)
        .where(
            InviteAnswer.user_id == InviteAsk.user_id,
            InviteAnswer.answered_at.is_not(None),
            other.playlist_id == Invite.playlist_id,
            other.user_id == Invite.user_id,
        )
        .correlate(InviteAsk, Invite)
        .exists()
    )


def _is_open() -> ColumnElement[bool]:
    """For the sender: one that the friend put away still counts, or they would find out."""
    return and_(InviteAsk.taken_back_at.is_(None), ~_answered())


class AskService:
    def list_asks(self, db: Session, *, user: AppUser) -> InviteAsks:
        sent = db.execute(
            select(InviteAsk.user_id, Invite.playlist_id)
            .join(InviteAsk.invite)
            .where(Invite.user_id == user.user_id, InviteAsk.taken_back_at.is_(None))
            .order_by(InviteAsk.asked_at, InviteAsk.user_id)
        )
        return InviteAsks(
            received=self._received(db, user=user),
            sent=[AskSent(user_id=user_id, playlist_id=playlist_id) for user_id, playlist_id in sent],
        )

    def ask(self, db: Session, *, user: AppUser, playlist_id: int, friend_id: int, tell: Tell = tell_nobody) -> None:
        playlist = PlaylistService().get_owned_playlist(db, user_id=user.user_id, playlist_id=playlist_id)
        friend = db.get(AppUser, friend_id)
        if not friend or not friend.is_active or not FriendService().are_friends(db, user.user_id, friend_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only ask your friends")
        link = InviteService().link(db, user=user, playlist_id=playlist_id, befriends=False)
        # Only what the sender already sees: a ranking that the friend hides must not be guessed from a refusal.
        theirs = select(Playlist.playlist_id).where(
            Playlist.user_id == friend_id, same_music(playlist.kind, playlist.deezer_id), ranked_by_friends(user)
        )
        if any(a.user_id == friend_id for a in link.answers) or db.scalar(theirs):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail=Said("{name} already ranks it", name=friend.username)
            )
        found = db.get(InviteAsk, (link.token, friend_id))
        if found and not found.taken_back_at:
            return
        self._check_room(db, user_id=user.user_id, friend=friend)
        if found:
            found.taken_back_at = None
            db.commit()
            return
        db.add(InviteAsk(token=link.token, user_id=friend_id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # pressed twice
            return
        waiting = [a for a in self._received(db, user=friend) if a.sender.user_id == user.user_id]
        tell(
            friend_id,
            asked_to_rank(user.username, title=playlist.title, token=link.token, by=user.user_id, nb=len(waiting)),
        )

    def take_back(self, db: Session, *, user: AppUser, playlist_id: int, friend_id: int) -> None:
        asks = db.scalars(
            select(InviteAsk)
            .join(InviteAsk.invite)
            .where(
                Invite.user_id == user.user_id,
                Invite.playlist_id == playlist_id,
                InviteAsk.user_id == friend_id,
                InviteAsk.taken_back_at.is_(None),
            )
        )
        for ask in asks:
            ask.taken_back_at = datetime.now(UTC)
        db.commit()

    def put_away(self, db: Session, *, user: AppUser, token: str) -> None:
        ask = db.get(InviteAsk, (token, user.user_id))
        if not ask:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nobody asked you this")
        ask.put_away_at = ask.put_away_at or datetime.now(UTC)
        db.commit()

    def tell_who_ranks_it_too(self, db: Session, *, user: AppUser, playlist_id: int, tell: Tell) -> None:
        """Once someone finished an album, for their friends who rank it. Those they answered already know."""
        mine = db.get(Playlist, playlist_id)
        if mine is None or mine.user_id != user.user_id or mine.album_id is None:
            return
        answered = (
            select(InviteAnswer.token)
            .join(Invite, Invite.token == InviteAnswer.token)
            .where(InviteAnswer.user_id == user.user_id, Invite.playlist_id == Playlist.playlist_id)
            .exists()
        )
        theirs = db.scalars(
            select(Playlist)
            .join(Playlist.user)
            .where(
                Playlist.user_id.in_(friends_of(user.user_id)),
                Playlist.album_id == mine.album_id,
                Playlist.placement_progress >= PODIUM_FROM,
                AppUser.is_active,
                AppUser.user_id.in_(select(Device.user_id)),
                ~answered,
            )
            .options(contains_eager(Playlist.user))
        ).all()
        for other in theirs:
            may_know = select(Playlist.playlist_id).where(
                Playlist.playlist_id == playlist_id, ranked_by_friends(other.user)
            )
            if db.scalar(may_know):
                tell(
                    other.user_id,
                    ranked_too(
                        user.username, title=mine.title, by=user.user_id, theirs=playlist_id, mine=other.playlist_id
                    ),
                )

    @staticmethod
    def _check_room(db: Session, *, user_id: int, friend: AppUser) -> None:
        by_friend = dict(
            db.execute(
                select(InviteAsk.user_id, func.count())
                .join(InviteAsk.invite)
                .where(Invite.user_id == user_id, _is_open())
                .group_by(InviteAsk.user_id)
            ).all()
        )
        detail = None
        if by_friend.get(friend.user_id, 0) >= MOST_FOR_ONE:
            detail = Said(
                "You already asked {name} for {n} rankings. Wait for an answer first",
                name=friend.username,
                n=MOST_FOR_ONE,
            )
        elif sum(by_friend.values()) >= MOST_OPEN:
            detail = Said("{n} rankings are waiting for your friends. Wait for some answers first", n=MOST_OPEN)
        if detail:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)

    @staticmethod
    def _received(db: Session, *, user: AppUser) -> list[AskReceived]:
        """What friends wait for, the latest first."""
        asks = db.scalars(
            select(InviteAsk)
            .join(InviteAsk.invite)
            .join(Invite.playlist)
            .where(
                InviteAsk.user_id == user.user_id,
                InviteAsk.put_away_at.is_(None),
                _is_open(),
                Invite.user_id.in_(friends_of(user.user_id)),
                opened_by_link(InviteAsk.token),
            )
            .options(contains_eager(InviteAsk.invite))
            .order_by(InviteAsk.asked_at.desc(), InviteAsk.token)
            .limit(MOST_SHOWN)
        ).all()
        if not asks:
            return []
        mine = {
            (p.kind, p.deezer_id): p
            for p in db.scalars(
                select(Playlist).where(
                    Playlist.user_id == user.user_id,
                    or_(*(same_music(a.invite.playlist.kind, a.invite.playlist.deezer_id) for a in asks)),
                )
            )
        }
        received = []
        for ask in asks:
            music = ask.invite.playlist
            own = mine.get((music.kind, music.deezer_id))
            received.append(
                AskReceived(
                    token=ask.token,
                    sender=UserSummary.model_validate(ask.invite.user),
                    kind=music.kind,
                    deezer_id=music.deezer_id,
                    title=music.title,
                    artist=music.artist,
                    picture_med=music.picture_med,
                    playlist_id=own.playlist_id if own else None,
                    is_ready=own is not None
                    and own.nb_comparisons > 0
                    and not Side(db, user_id=user.user_id, playlist=own).missing,
                )
            )
        return received
