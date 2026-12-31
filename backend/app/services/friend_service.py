from collections.abc import Collection
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, CompoundSelect, Subquery, and_, delete, func, or_, select, union, union_all
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.language import Said
from app.core.names import closenesses, plain
from app.models.app_user import AppUser
from app.models.block import Block
from app.models.friendship import Friendship
from app.models.group import GroupInvite
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.invite_ask import InviteAsk
from app.schemas.social import FriendsResponse, Relation, SuggestedFriend, UserSummary
from app.services.push_service import Tell, asked, tell_nobody
from app.services.put_away_service import put_away

SUGGESTIONS = 4
SEARCH_RESULTS = 10
# Requests without an answer that one person may have around.
MOST_WAITING = 50


def friends_of(user_id: int) -> CompoundSelect:
    """Ids of someone's friends, to use in an IN clause. Requests do not count."""
    accepted = Friendship.accepted_at.is_not(None)
    return union(
        select(Friendship.user_high_id).where(Friendship.user_low_id == user_id, accepted),
        select(Friendship.user_low_id).where(Friendship.user_high_id == user_id, accepted),
    )


# Older requests are no longer news.
LATELY = timedelta(days=7)


def _is_in(user_id: int) -> ColumnElement[bool]:
    return or_(Friendship.user_low_id == user_id, Friendship.user_high_id == user_id)


def asked_by(user_id: int) -> ColumnElement[bool]:
    """The requests that someone still waits for. One that was declined counts, or they would find out."""
    return and_(
        Friendship.requested_by_id == user_id, Friendship.accepted_at.is_(None), Friendship.taken_back_at.is_(None)
    )


def waiting_for(user_id: int) -> ColumnElement[bool]:
    """The requests that someone has to answer."""
    return and_(
        _is_in(user_id),
        Friendship.requested_by_id != user_id,
        Friendship.accepted_at.is_(None),
        Friendship.taken_back_at.is_(None),
        Friendship.put_away_at.is_(None),
    )


def linked_to(user_id: int) -> CompoundSelect:
    """Ids of those who are not to be suggested to someone: their friends, those with a request waiting on either side,
    and those whose request they declined."""
    is_linked = or_(
        Friendship.accepted_at.is_not(None),
        Friendship.taken_back_at.is_(None),
        and_(Friendship.put_away_at.is_not(None), Friendship.requested_by_id != user_id),
    )
    return union(
        select(Friendship.user_high_id).where(Friendship.user_low_id == user_id, is_linked),
        select(Friendship.user_low_id).where(Friendship.user_high_id == user_id, is_linked),
    )


def blocked_with(user_id: int) -> CompoundSelect:
    """Ids of those someone blocked, and of those who blocked them: for each, the other is not on Choosy."""
    return union(
        select(Block.blocked_id).where(Block.user_id == user_id),
        select(Block.user_id).where(Block.blocked_id == user_id),
    )


def friends_of_friends(user_id: int) -> Subquery:
    """`person_id`: the friends of each friend, as many times as there are friends in common; oneself included."""
    accepted = Friendship.accepted_at.is_not(None)
    # The friendship can be in either direction.
    return union_all(
        select(Friendship.user_high_id.label("person_id")).where(
            Friendship.user_low_id.in_(friends_of(user_id)), accepted
        ),
        select(Friendship.user_low_id).where(Friendship.user_high_id.in_(friends_of(user_id)), accepted),
    ).subquery()


def forget_asks(db: Session, user_id: int, other_id: int) -> None:
    """What each asked the other to rank, and the groups they invited them to, once they are no longer friends. Without
    the commit."""
    for sender_id, friend_id in ((user_id, other_id), (other_id, user_id)):
        links = select(Invite.token).where(Invite.user_id == sender_id)
        db.execute(delete(InviteAsk).where(InviteAsk.user_id == friend_id, InviteAsk.token.in_(links)))
        db.execute(delete(GroupInvite).where(GroupInvite.user_id == friend_id, GroupInvite.invited_by_id == sender_id))


def _seen_by(link: Friendship, user_id: int) -> Relation:
    """What this person knows of it: the one who asked never learns that they were declined."""
    if link.accepted_at:
        return "friends"
    if link.taken_back_at:
        return "none"
    if link.requested_by_id == user_id:
        return "sent"
    return "none" if link.put_away_at else "received"


class FriendService:
    def list_friends(self, db: Session, *, user_id: int) -> FriendsResponse:
        links = db.scalars(
            select(Friendship)
            .where(_is_in(user_id))
            .options(joinedload(Friendship.user_low), joinedload(Friendship.user_high))
            .order_by(Friendship.created_at.desc(), Friendship.user_low_id, Friendship.user_high_id)
        )
        answer = FriendsResponse(friends=[], received=[], sent=[])
        for link in links:
            seen = _seen_by(link, user_id)
            if seen != "none":
                getattr(answer, seen).append(UserSummary.model_validate(link.other(user_id)))
        # The requests to answer stay as they came, the latest first.
        for group in (answer.friends, answer.sent):
            group.sort(key=lambda u: u.username.lower())
        return answer

    def request(self, db: Session, *, user: AppUser, code: str, tell: Tell = tell_nobody) -> None:
        """
        Asks someone to be friends, or accepts if they asked first, even when their request was declined. Asking again
        says nothing: nobody is told, nor learns that they were declined.
        """
        user_id = user.user_id
        target = db.scalar(
            select(AppUser).where(
                AppUser.code == code, AppUser.is_active, AppUser.user_id.not_in(blocked_with(user_id))
            )
        )
        if not target or target.is_guest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This person is no longer on Choosy")
        other_id = target.user_id
        if other_id == user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That's you")

        link = self._link(db, user_id, other_id)
        if not link:
            self._check_room(db, user_id)
            low, high = sorted((user_id, other_id))
            link = Friendship(user_low_id=low, user_high_id=high)
            db.add(link)
        elif link.accepted_at:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You are already friends")
        elif link.requested_by_id == user_id:
            if link.taken_back_at:
                self._check_room(db, user_id)
                link.taken_back_at = None
                db.commit()
            return
        elif not link.taken_back_at:
            self._accept(db, link)
            return
        else:
            self._check_room(db, user_id)
        # A new request, or one that takes the place of the one the other person took back.
        link.requested_by_id, link.created_at = user_id, datetime.now(UTC)
        link.put_away_at = link.taken_back_at = None
        try:
            db.commit()
        except IntegrityError:
            # Both asked at the same moment, or one of them twice.
            db.rollback()
            if (link := self._link(db, user_id, other_id)) and link.requested_by_id == other_id:
                self._accept(db, link)
            return
        tell(other_id, asked(user.username, by=user_id, nb=self._asking(db, other_id)))

    @staticmethod
    def _check_room(db: Session, user_id: int) -> None:
        if db.scalar(select(func.count()).select_from(Friendship).where(asked_by(user_id))) >= MOST_WAITING:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=Said("{n} people have not answered you yet. Wait, or take a request back", n=MOST_WAITING),
            )

    @staticmethod
    def _asking(db: Session, user_id: int) -> int:
        """How many people asked lately, and still wait."""
        return db.scalar(
            select(func.count())
            .select_from(Friendship)
            .where(waiting_for(user_id), Friendship.created_at > datetime.now(UTC) - LATELY)
        )

    def accept(self, db: Session, *, user_id: int, other_id: int) -> None:
        link = self._link(db, user_id, other_id)
        if not link or link.accepted_at or link.requested_by_id == user_id or link.taken_back_at:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Friend request not found")
        self._accept(db, link)

    def befriend(self, db: Session, *, user_id: int, other_id: int) -> None:
        """Friends at once: both agreed in another way than a request. Harmless if they already are."""
        link = self._link(db, user_id, other_id)
        if not link:
            low, high = sorted((user_id, other_id))
            link = Friendship(user_low_id=low, user_high_id=high, requested_by_id=other_id)
            db.add(link)
        if link.accepted_at:
            return
        try:
            self._accept(db, link)
        except IntegrityError:
            # Sent twice, or a request came at the same moment.
            db.rollback()
            if (link := self._link(db, user_id, other_id)) and not link.accepted_at:
                self._accept(db, link)

    def befriend_by_links(self, db: Session, *, user_id: int, tokens: Collection[str] | None = None) -> None:
        """With those whose links offered it, once the guest who answered has an account. ``tokens``: only these."""
        answered = (
            select(Invite.user_id)
            .join(InviteAnswer, InviteAnswer.token == Invite.token)
            .where(
                InviteAnswer.user_id == user_id,
                Invite.befriends,
                Invite.user_id != user_id,
                Invite.user_id.not_in(blocked_with(user_id)),
            )
        )
        if tokens is not None:
            answered = answered.where(Invite.token.in_(tokens))
        for sender_id in db.scalars(answered.distinct()).all():
            self.befriend(db, user_id=user_id, other_id=sender_id)

    def remove(self, db: Session, *, user_id: int, other_id: int) -> None:
        """Ends a friendship, declines a request or takes one back. A request stays, out of sight: see `Friendship`."""
        link = self._link(db, user_id, other_id)
        seen = _seen_by(link, user_id) if link else "none"
        if seen == "friends":
            db.delete(link)
            forget_asks(db, user_id, other_id)
        elif seen == "received":
            link.put_away_at = datetime.now(UTC)
        elif seen == "sent":
            link.taken_back_at = datetime.now(UTC)
        else:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Friend not found")
        db.commit()

    def suggestions(self, db: Session, *, user_id: int) -> list[SuggestedFriend]:
        """Friends of friends, most friends in common first."""
        pairs = friends_of_friends(user_id)
        in_common = func.count()
        people = db.execute(
            select(AppUser, in_common)
            .join(pairs, pairs.c.person_id == AppUser.user_id)
            .where(
                AppUser.user_id != user_id,
                AppUser.user_id.not_in(linked_to(user_id)),
                AppUser.user_id.not_in(blocked_with(user_id)),
                AppUser.user_id.not_in(put_away(user_id, "person")),
                AppUser.is_active,
                AppUser.is_suggested,
                AppUser.visibility != "private",
                AppUser.is_guest.is_(False),
            )
            .group_by(AppUser.user_id)
            .order_by(in_common.desc(), AppUser.username)
            .limit(SUGGESTIONS)
        ).all()
        return [
            SuggestedFriend(
                **UserSummary.model_validate(person).model_dump(),
                nb_mutual_friends=count,
            )
            for person, count in people
        ]

    def search(self, db: Session, *, user_id: int, text: str) -> list[UserSummary]:
        """
        People whose name is close to the text, friends first among names as close.
        Those who do not want to be suggested, or whose profile is private, only answer to their exact name.
        """
        text = " ".join(text.split())
        typed = plain(text)
        if not typed:
            return []
        friends = set(db.scalars(friends_of(user_id)))
        # Compared here, like the albums: the database ignores neither accents nor mistakes by itself.
        people = db.execute(
            select(AppUser.user_id, AppUser.username, AppUser.is_suggested, AppUser.visibility).where(
                AppUser.user_id != user_id,
                AppUser.user_id.not_in(blocked_with(user_id)),
                AppUser.is_active,
                AppUser.is_guest.is_(False),
            )
        ).all()
        found = []
        for person, close in zip(people, closenesses(typed, [p.username for p in people]), strict=True):
            if close is None:
                continue
            is_open = person.is_suggested and person.visibility != "private"
            if is_open or person.user_id in friends or person.username.lower() == text.lower():
                found.append((close, person.user_id not in friends, plain(person.username), person.user_id))
        best = [person_id for *_, person_id in sorted(found)[:SEARCH_RESULTS]]
        by_id = {p.user_id: p for p in db.scalars(select(AppUser).where(AppUser.user_id.in_(best)))}
        return [UserSummary.model_validate(by_id[i]) for i in best if i in by_id]

    def mutual_friends(self, db: Session, user_id: int, other_id: int) -> list[UserSummary]:
        people = db.scalars(
            select(AppUser)
            .where(AppUser.user_id.in_(friends_of(user_id)), AppUser.user_id.in_(friends_of(other_id)))
            .order_by(AppUser.username)
        )
        return [UserSummary.model_validate(p) for p in people]

    def relation(self, db: Session, user_id: int, other_id: int) -> Relation:
        if user_id == other_id:
            return "self"
        link = self._link(db, user_id, other_id)
        return _seen_by(link, user_id) if link else "none"

    def are_friends(self, db: Session, user_id: int, other_id: int) -> bool:
        link = self._link(db, user_id, other_id)
        return link is not None and link.accepted_at is not None

    @staticmethod
    def _link(db: Session, user_id: int, other_id: int) -> Friendship | None:
        return db.get(Friendship, tuple(sorted((user_id, other_id))))

    @staticmethod
    def _accept(db: Session, link: Friendship) -> None:
        link.accepted_at = datetime.now(UTC)
        link.put_away_at = link.taken_back_at = None
        db.commit()
