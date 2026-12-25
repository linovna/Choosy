"""Links that compare: whoever opens one ranks the same music, then sees how compatible they are with the sender."""

import math
import secrets
import statistics
from collections.abc import Collection, Iterable, Mapping
from datetime import UTC, datetime
from itertools import combinations

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager

from app.core.ranking import COMPARABLE_FROM, DUELS_BEFORE_PAUSE
from app.models.app_user import AppUser
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.invites import (
    GroupPair,
    GroupPerson,
    InviteComparison,
    InviteGroup,
    InviteLink,
    InviteNews,
    InvitePublic,
    InviteStarted,
)
from app.schemas.profiles import PodiumTrack
from app.schemas.social import UserSummary
from app.services.access import compared_by_link, opened_by_link
from app.services.compatibility_service import MIN_TRACKS, Compatibility, Opinion, compare, opinions
from app.services.demo_service import INVITED_GUEST_TTL, clean_up, new_guest
from app.services.friend_service import FriendService, blocked_with
from app.services.playlist_service import PlaylistService
from app.services.profile_service import PODIUM, ProfileService
from app.services.push_service import Tell, answered, tell_nobody
from app.services.rating_service import TrackRating
from app.services.sharing_service import SharingService
from app.services.taste_service import InCommon, comparable_ratings

# Of those who answered, the latest: each is compared with all the others.
MAX_PEOPLE = 30
# Below that, the group is only a pair.
GROUP_FROM = 3


def duels_needed(nb_tracks: int) -> int:
    """
    Half a dose. Two people compare after one dose, which can be shorter than usual when some duels were skipped.
    """
    return max(1, math.ceil(min(nb_tracks, DUELS_BEFORE_PAUSE) / 2))


class Side:
    """
    The ranking of one person on this music. In a playlist ranked together, it comes from their own duels only: the mean
    is the taste of a group.
    """

    def __init__(self, db: Session, *, user_id: int, playlist: Playlist) -> None:
        self.user_id, self.playlist = user_id, playlist
        self.own = None
        nb_duels = playlist.nb_comparisons
        if playlist.nb_members:
            self.own = SharingService().ranking_of(
                db, user_id=user_id, playlist_id=playlist.playlist_id, member_id=user_id
            )
            # Each duel has two tracks. Those with a track hidden since do not help to compare.
            nb_duels = sum(t.matches_played for t in self.own) // 2
        self.missing = max(0, duels_needed(playlist.nb_tracks) - nb_duels)

    def rated(self, at_least: int) -> dict[int, TrackRating]:
        return {t.track_id: TrackRating(t.elo_rating, t.doubt) for t in self.own or [] if t.matches_played >= at_least}

    def top(self, db: Session) -> list[PodiumTrack]:
        if self.own is None:
            return ProfileService().top_tracks(db, [self.playlist])[self.playlist.playlist_id]
        return [PodiumTrack.model_validate(t.track) for t in self.own[:PODIUM]]


class Table:
    """The people around a link, whose rankings are read together, then compared two by two."""

    def __init__(self, db: Session, sides: Iterable[Side]) -> None:
        self.sides = {side.user_id: side for side in sides}
        alone = [side.playlist.playlist_id for side in self.sides.values() if side.own is None]
        # In a long playlist, most tracks have played a single duel by then: a first idea is better than no answer.
        self._ratings: list[dict[int, dict[int, TrackRating]]] = []
        for at_least in (COMPARABLE_FROM, 1):
            stored = comparable_ratings(db, alone, at_least=at_least)
            self._ratings.append(
                {
                    side.user_id: stored[side.playlist.playlist_id] if side.own is None else side.rated(at_least)
                    for side in self.sides.values()
                }
            )

    def compare(self, mine: int, theirs: int) -> Compatibility | None:
        me, them = self.sides[mine].playlist, self.sides[theirs].playlist
        for ratings in self._ratings:
            found = compare(
                [((them.kind, them.deezer_id), ratings[mine], ratings[theirs])],
                # A single has fewer tracks than that.
                min_tracks=max(2, min(MIN_TRACKS, me.nb_tracks, them.nb_tracks)),
            )
            if found:
                return found
        return None

    def opinions(self) -> dict[int, list[Opinion]]:
        """Of everyone, by track: only the tracks that all of them rated."""
        people = [opinions(ratings) for ratings in self._ratings[-1].values() if len(ratings) > 1]
        common = set.intersection(*(set(p) for p in people)) if people else set()
        return {track_id: [p[track_id] for p in people] for track_id in common}


class InviteService:
    def link(self, db: Session, *, user: AppUser, playlist_id: int, befriends: bool) -> InviteLink:
        """Always the same one for a person, a ranking and a choice: sending it again does not make another."""
        playlist = PlaylistService().get_playlist(db, user_id=user.user_id, playlist_id=playlist_id)
        if missing := Side(db, user_id=user.user_id, playlist=playlist).missing:
            duels = "1 more duel" if missing == 1 else f"{missing} more duels"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Play {duels} first, so that there is something to compare",
            )
        invite = self._link(db, user_id=user.user_id, playlist_id=playlist_id, befriends=befriends)
        return InviteLink(token=invite.token, answers=[_named(a) for a in self._answers(db, invite, viewer=user)])

    def read(self, db: Session, *, token: str, reader: AppUser | None = None) -> Invite:
        """``reader``: who opens it, when they are signed in."""
        query = select(Invite).join(Invite.playlist).where(Invite.token == token, opened_by_link(token))
        if reader:
            query = query.where(Invite.user_id.not_in(blocked_with(reader.user_id)))
        invite = db.scalar(query)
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
        """From now on, the sender and those who answer can compare with them."""
        invite = self.read(db, token=token, reader=user)
        sender_id = invite.user_id
        playlist_id = PlaylistService().same_for(db, source=invite.playlist, user_id=user.user_id).playlist_id
        if user.user_id != sender_id and not db.get(InviteAnswer, (token, user.user_id)):
            db.add(InviteAnswer(token=token, user_id=user.user_id))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()  # pressed twice
        return InviteStarted(playlist_id=playlist_id)

    def start_as_guest(self, db: Session, *, token: str) -> InviteStarted:
        """Even without the demo: a guest who was invited comes for this music only."""
        self.read(db, token=token)
        clean_up(db)
        user, access_token = new_guest(db, ttl=INVITED_GUEST_TTL)
        started = self.start(db, user=user, token=token)
        return InviteStarted(playlist_id=started.playlist_id, access_token=access_token)

    def name(self, db: Session, *, user: AppUser, token: str, name: str) -> None:
        answer = db.get(InviteAnswer, (token, user.user_id))
        if not answer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="You have not answered this link")
        answer.name = name
        db.commit()

    def compare(
        self, db: Session, *, user: AppUser, token: str, with_id: int | None = None, tell: Tell = tell_nobody
    ) -> InviteComparison:
        """
        With the sender, or with someone else who answered. Seeing the result is answering: no other moment has to think
        of telling the sender.
        """
        invite = self.read(db, token=token, reader=user)
        is_sender = invite.user_id == user.user_id
        mine = invite.playlist if is_sender else self._ranking_of(db, invite, user.user_id)
        answer = db.get(InviteAnswer, (token, user.user_id))
        people = {invite.user_id: UserSummary.model_validate(invite.user)}
        if with_id is not None and (is_sender or (answer and answer.answered_at)):
            people |= {a.user_id: _named(a) for a in self._answers(db, invite, viewer=user)}
        other_id = invite.user_id if with_id is None else with_id
        if other_id not in people or (with_id is not None and other_id == user.user_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="They have not answered this link")
        result = InviteComparison(
            is_sender=is_sender,
            has_joined=is_sender or answer is not None,
            person=people[other_id],
            relation=FriendService().relation(db, user.user_id, other_id),
            playlist_id=mine.playlist_id if mine else None,
            waiting_for=None,
        )
        theirs = invite.playlist if other_id == invite.user_id else self._ranking_of(db, invite, other_id)
        if other_id == user.user_id or not mine:
            return result
        their_side = Side(db, user_id=other_id, playlist=theirs) if theirs else None
        if not their_side or their_side.missing:  # they started over
            result.waiting_for = "sender"
            return result
        my_side = Side(db, user_id=user.user_id, playlist=mine)
        if my_side.missing:
            result.waiting_for = "me"
            return result
        if not result.has_joined:
            return result
        compatibility = Table(db, [my_side, their_side]).compare(user.user_id, other_id)
        if not compatibility:
            result.waiting_for = "me"
            return result
        if answer and user.is_guest and not answer.name:
            result.needs_name = True
            return result
        if answer and not answer.answered_at:
            answer.answered_at = datetime.now(UTC)
            db.commit()
            unseen = select(func.count()).where(
                InviteAnswer.token == token, InviteAnswer.answered_at.is_not(None), InviteAnswer.seen_at.is_(None)
            )
            name, title = _named(answer).username, invite.playlist.title
            tell(invite.user_id, answered(name, title=title, token=token, by=user.user_id, nb=db.scalar(unseen)))
        if is_sender:
            self._see(db, [a for a in self._answers(db, invite, viewer=user) if a.user_id == other_id])
        source = (theirs.kind, theirs.deezer_id)
        described = ProfileService().describe(db, InCommon(compatibility, {source: mine}, {source: theirs}))
        result.my_top, result.their_top = my_side.top(db), their_side.top(db)
        # The sender, and everyone who answered: themselves too.
        result.nb_people = 1 + len(self._answers(db, invite, viewer=user))
        if user.is_guest:
            # Enough to care, the songs at both ends; the others and the rest of the songs are what an account gives.
            result.is_brief = True
            result.compatibility = described.model_copy(
                update={"both_love": [], "disagreements": described.disagreements[:1]}
            )
            return result
        result.compatibility = described
        return result

    def group(self, db: Session, *, user: AppUser, token: str) -> InviteGroup:
        """Everyone around the links of this sender for this ranking. For those who are part of it."""
        invite = self.read(db, token=token, reader=user)
        answers = self._answers(db, invite, viewer=user)
        people = {invite.user_id: UserSummary.model_validate(invite.user), **{a.user_id: _named(a) for a in answers}}
        if user.user_id not in people:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="You have not answered this link")
        if user.is_guest:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Create an account to see everyone")
        if user.user_id == invite.user_id:
            self._see(db, answers)
        # The friendship of the sender was for those they sent it to, not for whoever it is passed on to.
        passed_on = self._link(db, user_id=invite.user_id, playlist_id=invite.playlist_id, befriends=False).token
        rankings = self._rankings_of(db, invite, people.keys() - {invite.user_id})
        rankings[invite.user_id] = invite.playlist
        sides = [Side(db, user_id=i, playlist=p) for i, p in rankings.items()]
        table = Table(db, [side for side in sides if not side.missing])
        if user.user_id not in table.sides:
            return InviteGroup(token=passed_on, people=[])
        scores = {
            (a, b): found.score for a, b in combinations(sorted(table.sides), 2) if (found := table.compare(a, b))
        }
        me = user.user_id
        mine = {a if b == me else b: score for (a, b), score in scores.items() if me in (a, b)}
        group = InviteGroup(
            token=passed_on,
            people=[
                GroupPerson(**people[i].model_dump(), is_sender=i == invite.user_id, compatibility=mine[i])
                for i in sorted(mine, key=lambda i: (-mine[i], i))
            ],
        )
        if len(table.sides) >= GROUP_FROM and scores:
            closest = max(scores, key=lambda pair: scores[pair])
            group.closest = GroupPair(people=[people[i] for i in closest], compatibility=scores[closest])
            favourite, divides = common_taste(table.opinions())
            tracks = {
                t.track_id: PodiumTrack.model_validate(t)
                for t in db.scalars(select(Track).where(Track.track_id.in_([favourite, divides])))
            }
            group.favourite, group.divides = tracks.get(favourite), tracks.get(divides)
        return group

    def news(self, db: Session, *, user: AppUser) -> list[InviteNews]:
        """The answers that the user has not seen yet, by ranking, the latest first."""
        answers = db.scalars(
            select(InviteAnswer)
            .join(InviteAnswer.invite)
            .where(
                Invite.user_id == user.user_id,
                InviteAnswer.answered_at.is_not(None),
                InviteAnswer.seen_at.is_(None),
            )
            .options(contains_eager(InviteAnswer.invite))
            .order_by(InviteAnswer.answered_at.desc())
            .limit(MAX_PEOPLE)
        )
        news: dict[int, InviteNews] = {}
        for answer in answers:
            playlist = answer.invite.playlist
            about = news.setdefault(
                playlist.playlist_id,
                InviteNews(
                    token=answer.token,
                    playlist_id=playlist.playlist_id,
                    kind=playlist.kind,
                    title=playlist.title,
                    picture_med=playlist.picture_med,
                    people=[],
                ),
            )
            about.people.append(_named(answer))
        return list(news.values())

    def befriend(self, db: Session, *, user: AppUser, token: str) -> None:
        """Accepts the friendship that came with the link."""
        invite = self.read(db, token=token, reader=user)
        if not invite.befriends:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This link doesn't offer a friendship")
        if invite.user_id == user.user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That's you")
        FriendService().befriend(db, user_id=user.user_id, other_id=invite.user_id)

    @staticmethod
    def _link(db: Session, *, user_id: int, playlist_id: int, befriends: bool) -> Invite:
        same = select(Invite).where(
            Invite.playlist_id == playlist_id, Invite.user_id == user_id, Invite.befriends.is_(befriends)
        )
        if not (invite := db.scalar(same)):
            db.add(
                Invite(token=secrets.token_urlsafe(9), playlist_id=playlist_id, user_id=user_id, befriends=befriends)
            )
            try:
                db.commit()
            except IntegrityError:
                db.rollback()  # asked twice: the other request was faster
            invite = db.scalars(same).one()
        return invite

    @staticmethod
    def _answers(db: Session, invite: Invite, *, viewer: AppUser) -> list[InviteAnswer]:
        """To both links of this sender for this ranking, one for each person, the latest first."""
        answers = db.scalars(
            select(InviteAnswer)
            .join(InviteAnswer.invite)
            .where(
                Invite.playlist_id == invite.playlist_id,
                Invite.user_id == invite.user_id,
                InviteAnswer.answered_at.is_not(None),
                InviteAnswer.user.has(AppUser.is_active),
                InviteAnswer.user_id.not_in(blocked_with(viewer.user_id)),
            )
            .order_by(InviteAnswer.answered_at.desc(), InviteAnswer.user_id)
            .limit(MAX_PEOPLE)
        )
        return list({a.user_id: a for a in answers}.values())

    @staticmethod
    def _see(db: Session, answers: list[InviteAnswer]) -> None:
        new = [a for a in answers if not a.seen_at]
        for answer in new:
            answer.seen_at = datetime.now(UTC)
        if new:
            db.commit()

    @staticmethod
    def _rankings_of(db: Session, invite: Invite, user_ids: Collection[int]) -> dict[int, Playlist]:
        rows = db.scalars(select(Playlist).where(compared_by_link(invite.playlist, user_ids)))
        return {p.user_id: p for p in rows}

    def _ranking_of(self, db: Session, invite: Invite, user_id: int) -> Playlist | None:
        return self._rankings_of(db, invite, [user_id]).get(user_id)


def common_taste(opinions: Mapping[int, list[Opinion]]) -> tuple[int | None, int | None]:
    """The track a group loves most, and the one it agrees on the least: of the spread of opinions, what doubt does not
    explain. None when nothing stands out."""

    def loved(track_id: int) -> float:
        return statistics.fmean(o.love for o in opinions[track_id])

    def spread(track_id: int) -> float:
        own = opinions[track_id]
        return statistics.variance(o.love for o in own) - statistics.fmean(o.doubt**2 for o in own)

    if not opinions:
        return None, None
    favourite = max(sorted(opinions), key=loved)
    others = [t for t in sorted(opinions) if t != favourite and spread(t) > 0]
    return favourite, max(others, key=spread) if others else None


def _named(answer: InviteAnswer) -> UserSummary:
    """A guest goes by the name they gave."""
    person = UserSummary.model_validate(answer.user)
    return person.model_copy(update={"username": answer.name}) if answer.user.is_guest and answer.name else person
