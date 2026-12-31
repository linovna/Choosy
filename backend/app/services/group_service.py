"""Groups: people, friends or not, whose rankings of the same music make one. The rules are in docs/social-rules.md."""

import secrets
from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import Select, delete, false, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.core.language import say, spoken
from app.core.names import closenesses, plain
from app.core.ranking import PODIUM_FROM
from app.models.activity import Activity
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.group import Group, GroupInvite, GroupMember, GroupProposal
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.groups import (
    GroupCard,
    GroupInvited,
    GroupMine,
    GroupMusic,
    GroupPage,
    GroupPodium,
    GroupPreview,
    GroupProposed,
    GroupRanked,
    GroupRequest,
    GroupUpdate,
    GuestJoined,
    Member,
    ProposeRequest,
    Voice,
    Waiting,
)
from app.schemas.home import ActiveGroup, MovingTrack
from app.schemas.playlists import Kind
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic
from app.services.access import (
    counted_in_group,
    group_listed_to,
    invited_to_group,
    member_of,
    open_to,
    open_to_everyone,
)
from app.services.catalog_service import ImportIssues, get_album
from app.services.deezer_service import DeezerService
from app.services.demo_service import clean_up, invited_guest
from app.services.friend_service import blocked_with, friends_of
from app.services.matchup_service import SKIPPED
from app.services.playlist_service import PlaylistService, same_music
from app.services.push_service import Tell, invited_to_join, tell_nobody
from app.services.together_service import FROM, MOST_PEOPLE, Together, TogetherHistory, TogetherService
from app.services.user_service import end_empty_groups

MAX_FACES = 5
# Their covers, in the list of groups.
MAX_COVERS = 5
MAX_FOUND = 24
MAX_RANKINGS = 60
# Proposed to a group: a list to go through together, not a library. The oldest ones leave.
MAX_PROPOSED = 12
# Read to find a name: the latest.
MAX_READ = 5000
# On the home page: the group in which people played since then, and what changed the most in its ranking.
LATELY = timedelta(days=7)
MOVES = 3
# What a move weighs to be told: two places anywhere, or one that reaches the first or the second place.
TELLS = 2
# The last ones played, each computed on its own.
MUSIC_TRIED = 8


# With `GroupMember` and `AppUser` joined, for several groups at once: the rule of `counted_in_group`, and enough duels.
COUNTED = (
    AppUser.is_active,
    GroupMember.removed_at.is_(None),
    Playlist.is_hidden.is_(False),
    Playlist.placement_progress >= PODIUM_FROM,
)


@dataclass(frozen=True)
class Seen:
    """The members of a group, the oldest first, and those that the reader may know of."""

    everyone: list[AppUser]
    shown: list[AppUser]
    named: set[int]
    """Those whom a manager made one, and whoever made the group."""

    @property
    def managers(self) -> set[int]:
        """Never empty while someone has an account there: the oldest one manages the group when nobody named does."""
        members = [p.user_id for p in self.everyone if not p.is_guest]
        return self.named.intersection(members) or set(members[:1])


class GroupService:
    def create(self, db: Session, *, user: AppUser, wanted: GroupRequest, tell: Tell = tell_nobody) -> GroupPage:
        group = Group(
            code=secrets.token_urlsafe(9), name=wanted.name, plain_name=plain(wanted.name), is_open=wanted.is_open
        )
        db.add(group)
        db.flush()
        db.add(GroupMember(group_id=group.group_id, user_id=user.user_id, joined_at=datetime.now(UTC), is_manager=True))
        if wanted.playlist_id is not None:
            self._propose(db, user=user, group=group, music=self._mine(db, user, wanted.playlist_id))
        new = self._invite(db, user=user, group=group, friend_ids=wanted.invite)
        db.commit()
        self._tell(user, group, new, tell)
        return self.page(db, viewer=user, code=group.code)

    def read(self, db: Session, *, code: str) -> Group:
        """Its address is enough to open a group, listed or not."""
        group = db.scalar(select(Group).where(Group.code == code))
        if not group:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This group doesn't exist any more")
        return group

    def list_mine(self, db: Session, *, user: AppUser) -> list[GroupMine]:
        groups = db.scalars(select(Group).where(member_of(user.user_id)).order_by(Group.group_id.desc())).all()
        cards = self._cards(db, user, groups)
        covers = self._covers(db, groups)
        to_rank = self._to_rank(db, user, groups)
        return [
            GroupMine(**card.model_dump(), covers=covers[g.group_id], to_rank=to_rank[g.group_id])
            for g, card in zip(groups, cards, strict=True)
        ]

    def list_of(self, db: Session, *, viewer: AppUser, person: AppUser) -> list[GroupCard]:
        """On a profile that the viewer may see."""
        groups = db.scalars(
            select(Group).where(member_of(person.user_id), group_listed_to(viewer)).order_by(Group.group_id.desc())
        )
        return self._cards(db, viewer, groups.all())

    def search(self, db: Session, *, viewer: AppUser, text: str) -> list[GroupCard]:
        """By name, the closest first."""
        typed = plain(" ".join(text.split()))
        if not typed:
            return []
        names = db.execute(
            select(Group.group_id, Group.plain_name)
            .where(group_listed_to(viewer))
            .order_by(Group.group_id.desc())
            .limit(MAX_READ)
        ).all()
        answers = zip(names, closenesses(typed, [name for _, name in names]), strict=True)
        close = [(near, -group_id) for (group_id, _), near in answers if near is not None]
        best = [-group_id for _, group_id in sorted(close)[:MAX_FOUND]]
        by_id = {g.group_id: g for g in db.scalars(select(Group).where(Group.group_id.in_(best)))}
        cards = self._cards(db, viewer, [by_id[i] for i in best if i in by_id])
        # Only suspended accounts are left in the others.
        return [card for card in cards if card.nb_people > 0]

    def list_about(self, db: Session, *, user: AppUser, kind: Kind, deezer_id: int) -> list[GroupCard]:
        """The groups someone is in where enough people rank this music."""
        groups = db.scalars(select(Group).where(member_of(user.user_id)).order_by(Group.group_id.desc())).all()
        counts = {
            group_id: nb_people
            for group_id, nb_people in db.execute(
                select(GroupMember.group_id, func.count())
                .join(Playlist, Playlist.user_id == GroupMember.user_id)
                .join(AppUser, AppUser.user_id == GroupMember.user_id)
                .where(
                    GroupMember.group_id.in_([g.group_id for g in groups]),
                    same_music(kind, deezer_id),
                    *COUNTED,
                )
                .group_by(GroupMember.group_id)
            )
        }
        found = [g for g in groups if counts.get(g.group_id, 0) >= FROM]
        if kind == "playlist":
            count = TogetherService().nb_people_of_group
            found = [g for g in found if count(db, group_id=g.group_id, kind=kind, deezer_id=deezer_id) >= FROM]
        return self._cards(db, user, found)

    def lately(self, db: Session, *, user: AppUser) -> ActiveGroup | None:
        """
        The ranking of a group of theirs in which at least two members played lately, one of them someone else: of the
        last ones that someone else played, the one that changed the most. None when nothing worth telling changed.
        Whoever they blocked, or who blocked them, played nothing as far as they know.
        """
        since = datetime.now(UTC) - LATELY
        last_answer = (
            select(func.max(Comparison.created_at))
            .where(Comparison.playlist_id == Playlist.playlist_id, Comparison.result != SKIPPED)
            .correlate(Playlist)
            .scalar_subquery()
        )
        rows = db.execute(
            select(Group, Playlist.user_id, Playlist.album_id, Playlist.deezer_playlist_id)
            .join(GroupMember, GroupMember.group_id == Group.group_id)
            .join(AppUser, AppUser.user_id == GroupMember.user_id)
            .join(Playlist, Playlist.user_id == GroupMember.user_id)
            .where(
                member_of(user.user_id),
                *COUNTED,
                Playlist.user_id.not_in(blocked_with(user.user_id)),
                # Spares looking into the rankings of those who did not come.
                Playlist.user_id.in_(select(Activity.user_id).where(Activity.day >= since.date())),
                last_answer > since,
            )
            .order_by(last_answer.desc(), Playlist.playlist_id, Group.group_id.desc())
        ).all()
        groups: dict[int, Group] = {}
        played: dict[tuple[int, Kind, int], list[int]] = defaultdict(list)
        by_others: dict[tuple[int, Kind, int], None] = {}
        for group, user_id, album_id, deezer_playlist_id in rows:
            groups[group.group_id] = group
            music = ("album", album_id) if album_id is not None else ("playlist", deezer_playlist_id)
            played[group.group_id, *music].append(user_id)
            if user_id != user.user_id:
                by_others.setdefault((group.group_id, *music))

        shared = [found for found in by_others if len(played[found]) >= FROM]
        together = TogetherService()
        most, best = 0.0, None
        for group_id, kind, deezer_id in shared[:MUSIC_TRIED]:
            rankings, songs = together.rankings_of_group(db, group_id=group_id, kind=kind, deezer_id=deezer_id)
            counted = {p.user_id: p for p in rankings}
            players = [i for i in played[group_id, kind, deezer_id] if i in counted]
            others = [i for i in players if i != user.user_id]
            if len(players) < FROM or not others:
                continue
            moves = telling_moves(together.lately(db, rankings, songs, since=since))
            news = sum(weight_of(place, moved) for _, place, moved in moves)
            if news > most:
                most, best = news, (group_id, kind, deezer_id, counted, others, moves)
        if best is None:
            return None
        group_id, kind, deezer_id, counted, others, moves = best
        group = groups[group_id]
        people = self._people(db, user, [group])[group_id]
        shown = {p.user_id: p for p in people.shown}
        # Someone may have renamed a playlist: see `_rankings`.
        example = counted.get(user.user_id) or min(
            (p for i, p in counted.items() if i in shown), key=lambda p: p.playlist_id
        )
        card = _card(group, people)
        return ActiveGroup(
            code=card.code,
            name=card.name,
            people=card.people,
            nb_people=card.nb_people,
            music=_music(example),
            moves=[
                MovingTrack(track=TrackPublic.model_validate(t), place=place, moved=moved) for t, place, moved in moves
            ],
            players=[_named(shown[i]) for i in others if i in shown],
        )

    def preview(self, db: Session, *, code: str) -> GroupPreview:
        """For someone signed out: of the people, only those whom anyone may see."""
        group = self.read(db, code=code)
        people = self._people(db, None, [group])[group.group_id]
        latest = db.scalar(_proposed_to(group).limit(1))
        return GroupPreview(
            **_card(group, people).model_dump(),
            music=GroupMusic.model_validate(latest, from_attributes=True) if latest else None,
            is_full=len(people.everyone) >= MOST_PEOPLE,
        )

    def page(self, db: Session, *, viewer: AppUser, code: str) -> GroupPage:
        group = self.read(db, code=code)
        people = self._people(db, viewer, [group])[group.group_id]
        managers = people.managers
        role = None
        if any(p.user_id == viewer.user_id for p in people.everyone):
            role = "manager" if viewer.user_id in managers else "member"
        return GroupPage(
            **_card(group, people).model_dump(),
            role=role,
            is_full=len(people.everyone) >= MOST_PEOPLE,
            members=[
                Member(**_named(p).model_dump(), is_manager=p.user_id in managers, is_guest=p.is_guest)
                for p in people.shown
            ],
            proposed=self._proposed(db, group, viewer=viewer, people=people) if role else [],
            waiting=self._waiting(db, group, viewer=viewer, is_manager=role == "manager") if role else [],
            rankings=self._rankings(db, group, viewer=viewer, shown=people.shown),
        )

    def update(self, db: Session, *, user: AppUser, code: str, wanted: GroupUpdate) -> GroupPage:
        group, _ = self._managed(db, user=user, code=code)
        if wanted.name is not None:
            group.name, group.plain_name = wanted.name, plain(wanted.name)
        if wanted.is_open is not None:
            group.is_open = wanted.is_open
        db.commit()
        return self.page(db, viewer=user, code=code)

    def end(self, db: Session, *, user: AppUser, code: str) -> None:
        db.delete(self._managed(db, user=user, code=code)[0])
        db.commit()

    def join(self, db: Session, *, user: AppUser, code: str) -> GroupPage:
        """From now on, their rankings count in it."""
        group = self.read(db, code=code)
        # Two people at once must not both take the last place.
        db.scalar(select(Group.group_id).where(Group.group_id == group.group_id).with_for_update())
        known = db.get(GroupMember, (group.group_id, user.user_id))
        # Once removed, only an invitation lets them back in.
        if known and known.removed_at and not db.scalar(self._invites_for(user).where(Group.code == code)):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can't join this group")
        if not known or known.removed_at:
            self._check_room(db, group)
            db.execute(
                delete(GroupInvite).where(GroupInvite.group_id == group.group_id, GroupInvite.user_id == user.user_id)
            )
            if known:
                known.removed_at, known.joined_at = None, datetime.now(UTC)
            else:
                db.add(GroupMember(group_id=group.group_id, user_id=user.user_id, joined_at=datetime.now(UTC)))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()  # pressed twice
        return self.page(db, viewer=user, code=code)

    def join_as_guest(self, db: Session, *, code: str, in_app: bool = False) -> GuestJoined:
        """For someone signed out, who creates an account later if they want. They have something to rank at once."""
        self.read(db, code=code)
        clean_up(db)
        user, access_token = invited_guest(db, in_app=in_app)
        self.join(db, user=user, code=code)
        first = self._give_music(db, user=user, group=self.read(db, code=code))
        return GuestJoined(playlist_id=first, access_token=access_token)

    def invited(self, db: Session, *, user: AppUser) -> list[GroupInvited]:
        """By whom and to which groups, the latest first. Several friends may invite to the same one."""
        latest: dict[int, AppUser] = {}
        groups: dict[int, Group] = {}
        for group, sender in db.execute(
            self._invites_for(user).order_by(GroupInvite.invited_at.desc(), GroupInvite.invited_by_id)
        ):
            groups[group.group_id] = group
            latest.setdefault(group.group_id, sender)
        cards = self._cards(db, user, list(groups.values()))
        return [
            GroupInvited(sender=_named(latest[group_id]), group=card)
            for group_id, card in zip(groups, cards, strict=True)
        ]

    def invite(
        self, db: Session, *, user: AppUser, code: str, friend_ids: Sequence[int], tell: Tell = tell_nobody
    ) -> GroupPage:
        """Friends only: anyone else comes by the link."""
        group = self._joined(db, user=user, code=code)
        self._check_room(db, group)
        new = self._invite(db, user=user, group=group, friend_ids=friend_ids)
        db.commit()
        self._tell(user, group, new, tell)
        return self.page(db, viewer=user, code=code)

    def take_back(self, db: Session, *, user: AppUser, code: str, friend_id: int) -> GroupPage:
        """One's own; for a manager, those of anyone."""
        group = self._joined(db, user=user, code=code)
        invites = select(GroupInvite).where(GroupInvite.group_id == group.group_id, GroupInvite.user_id == friend_id)
        if user.user_id not in self._people(db, user, [group])[group.group_id].managers:
            invites = invites.where(GroupInvite.invited_by_id == user.user_id)
        for invite in db.scalars(invites):
            invite.taken_back_at = datetime.now(UTC)
        db.commit()
        return self.page(db, viewer=user, code=code)

    def put_away(self, db: Session, *, user: AppUser, code: str) -> list[GroupInvited]:
        group = self.read(db, code=code)
        for invite in db.scalars(
            select(GroupInvite).where(GroupInvite.group_id == group.group_id, GroupInvite.user_id == user.user_id)
        ):
            invite.put_away_at = invite.put_away_at or datetime.now(UTC)
        db.commit()
        return self.invited(db, user=user)

    def propose(
        self, db: Session, *, user: AppUser, code: str, wanted: ProposeRequest, deezer: DeezerService
    ) -> GroupPage:
        group = self._joined(db, user=user, code=code)
        if wanted.playlist_id is not None:
            self._propose(db, user=user, group=group, music=self._mine(db, user, wanted.playlist_id))
        else:
            # Kept here from now on, so that whoever ranks it waits for Deezer no more.
            album = get_album(db, wanted.album_id, deezer=deezer, issues=ImportIssues())
            music = GroupMusic(
                kind="album",
                deezer_id=album.album_id,
                title=album.title,
                artist=album.artist,
                picture_med=album.cover_med,
                picture_big=album.cover_big,
            )
            self._propose(db, user=user, group=group, music=music)
        db.commit()
        return self.page(db, viewer=user, code=code)

    def withdraw(self, db: Session, *, user: AppUser, code: str, kind: Kind, deezer_id: int) -> GroupPage:
        """One's own; for a manager, those of anyone. The rankings of each stay."""
        group = self._joined(db, user=user, code=code)
        proposal = db.get(GroupProposal, (group.group_id, kind, deezer_id))
        if proposal:
            if proposal.proposed_by_id != user.user_id:
                self._managed(db, user=user, code=code)
            db.delete(proposal)
            db.commit()
        return self.page(db, viewer=user, code=code)

    def where_proposed(self, db: Session, *, user: AppUser, kind: Kind, deezer_id: int) -> list[str]:
        return list(
            db.scalars(
                select(Group.code)
                .join(GroupProposal, GroupProposal.group_id == Group.group_id)
                .where(member_of(user.user_id), GroupProposal.kind == kind, GroupProposal.deezer_id == deezer_id)
            )
        )

    def leave(self, db: Session, *, user: AppUser, code: str) -> None:
        """Their duels leave the ranking too, its past included."""
        group = self.read(db, code=code)
        # The last two may leave at once: the second must see that nobody is left.
        db.scalar(select(Group.group_id).where(Group.group_id == group.group_id).with_for_update())
        member = db.get(GroupMember, (group.group_id, user.user_id))
        if member and not member.removed_at:
            db.delete(member)
            self._forget_invites_by(db, group, user.user_id)
            db.flush()
            end_empty_groups(db, [group.group_id])
            db.commit()

    def remove(self, db: Session, *, user: AppUser, code: str, member_id: int) -> GroupPage:
        """They are not told, and the link no longer lets them in: a manager has to invite them."""
        group, _ = self._managed(db, user=user, code=code)
        if member_id == user.user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Leave the group instead")
        if member := db.get(GroupMember, (group.group_id, member_id)):
            member.removed_at = datetime.now(UTC)
            member.is_manager = False
            self._forget_invites_by(db, group, member_id)
            db.execute(
                delete(GroupInvite).where(GroupInvite.group_id == group.group_id, GroupInvite.user_id == member_id)
            )
            db.commit()
        return self.page(db, viewer=user, code=code)

    def set_manager(self, db: Session, *, user: AppUser, code: str, member_id: int, is_manager: bool) -> GroupPage:
        """Managers are equal: each may name another one, or take it back, from themselves too."""
        group, people = self._managed(db, user=user, code=code)
        if not any(p.user_id == member_id and not p.is_guest for p in people.everyone):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Only a member with an account can do this"
            )
        managers = people.managers | {member_id} if is_manager else people.managers - {member_id}
        if not managers:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A group needs at least one manager")
        # All of them: the oldest member may have managed it without being named.
        for member in db.scalars(select(GroupMember).where(GroupMember.group_id == group.group_id)):
            member.is_manager = member.user_id in managers
        db.commit()
        return self.page(db, viewer=user, code=code)

    def ranking(
        self, db: Session, *, viewer: AppUser, code: str, kind: Kind, deezer_id: int
    ) -> tuple[Together, list[Voice]]:
        """The ranking, and the people behind it whom the viewer may know of."""
        group = self.read(db, code=code)
        found = TogetherService().get_of_group(db, group_id=group.group_id, kind=kind, deezer_id=deezer_id)
        counted = {p.user_id for p in found.people}
        shown = self._people(db, viewer, [group])[group.group_id].shown
        return found, [Voice(**_named(p).model_dump(), is_guest=p.is_guest) for p in shown if p.user_id in counted]

    def podiums(self, db: Session, *, viewer: AppUser, code: str) -> list[GroupPodium]:
        """Of all its rankings. Apart from its page, which does not wait for this calculation."""
        group = self.read(db, code=code)
        shown = self._people(db, viewer, [group])[group.group_id].shown
        music = [(m.kind, m.deezer_id) for m in self._rankings(db, group, viewer=viewer, shown=shown)]
        found = TogetherService().podiums_of_group(db, group_id=group.group_id, music=music)
        return [
            GroupPodium(
                kind=kind,
                deezer_id=deezer_id,
                tracks=[TrackPublic.model_validate(t) for t in tracks],
                people=[_named(p) for p in shown if p.user_id in counted][:MAX_FACES],
            )
            for (kind, deezer_id), (counted, tracks) in found.items()
        ]

    def history(self, db: Session, *, code: str, kind: Kind, deezer_id: int) -> TogetherHistory:
        group = self.read(db, code=code)
        return TogetherService().history_of_group(db, group_id=group.group_id, kind=kind, deezer_id=deezer_id)

    def _joined(self, db: Session, *, user: AppUser, code: str) -> Group:
        group = self.read(db, code=code)
        member = db.get(GroupMember, (group.group_id, user.user_id))
        if not member or member.removed_at:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the group first")
        return group

    def _managed(self, db: Session, *, user: AppUser, code: str) -> tuple[Group, Seen]:
        group = self.read(db, code=code)
        people = self._people(db, user, [group])[group.group_id]
        if user.user_id not in people.managers:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only a manager of the group can do this")
        return group, people

    @staticmethod
    def _check_room(db: Session, group: Group) -> None:
        nb_people = db.scalar(
            select(func.count()).where(GroupMember.group_id == group.group_id, GroupMember.removed_at.is_(None))
        )
        if nb_people >= MOST_PEOPLE:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This group is full")

    @staticmethod
    def _invites_for(user: AppUser):
        sender = aliased(AppUser)
        return (
            select(Group, sender)
            .join(GroupInvite, GroupInvite.group_id == Group.group_id)
            .join(sender, sender.user_id == GroupInvite.invited_by_id)
            .where(invited_to_group(user.user_id))
        )

    def _invite(self, db: Session, *, user: AppUser, group: Group, friend_ids: Sequence[int]) -> list[int]:
        """Without the commit. Those who were not invited before: they are told, once."""
        wanted = set(friend_ids)
        if not wanted:
            return []
        friends = set(
            db.scalars(
                select(AppUser.user_id).where(
                    AppUser.user_id.in_(wanted), AppUser.user_id.in_(friends_of(user.user_id)), AppUser.is_active
                )
            )
        )
        if friends != wanted:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only invite your friends")
        members = {
            m.user_id: m
            for m in db.scalars(
                select(GroupMember).where(GroupMember.group_id == group.group_id, GroupMember.user_id.in_(wanted))
            )
        }
        # Who was removed is not said to anyone but the managers, who may change their mind.
        managers = self._people(db, user, [group])[group.group_id].managers
        if user.user_id not in managers and any(m.removed_at for m in members.values()):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Only a manager of the group can invite them"
            )
        known = {
            i.user_id: i
            for i in db.scalars(
                select(GroupInvite).where(
                    GroupInvite.group_id == group.group_id,
                    GroupInvite.invited_by_id == user.user_id,
                    GroupInvite.user_id.in_(wanted),
                )
            )
        }
        new = []
        for friend_id in sorted(wanted):
            if (member := members.get(friend_id)) and not member.removed_at:
                continue
            if before := known.get(friend_id):
                before.taken_back_at = None
            else:
                db.add(GroupInvite(group_id=group.group_id, user_id=friend_id, invited_by_id=user.user_id))
                new.append(friend_id)
        db.flush()
        return new

    @staticmethod
    def _tell(user: AppUser, group: Group, friend_ids: Sequence[int], tell: Tell) -> None:
        for friend_id in friend_ids:
            tell(friend_id, invited_to_join(user.username, group=group.name, code=group.code, by=user.user_id))

    @staticmethod
    def _forget_invites_by(db: Session, group: Group, user_id: int) -> None:
        """Once they are no longer a member. Without the commit."""
        db.execute(
            delete(GroupInvite).where(GroupInvite.group_id == group.group_id, GroupInvite.invited_by_id == user_id)
        )

    @staticmethod
    def _waiting(db: Session, group: Group, *, viewer: AppUser, is_manager: bool) -> list[Waiting]:
        invites = (
            select(AppUser, func.count(GroupInvite.put_away_at) == func.count())
            .join(GroupInvite, GroupInvite.user_id == AppUser.user_id)
            .where(
                GroupInvite.group_id == group.group_id,
                GroupInvite.taken_back_at.is_(None),
                AppUser.is_active,
                AppUser.user_id.not_in(blocked_with(viewer.user_id)),
                AppUser.user_id.not_in(
                    select(GroupMember.user_id).where(
                        GroupMember.group_id == group.group_id, GroupMember.removed_at.is_(None)
                    )
                ),
            )
            .group_by(AppUser.user_id)
            .order_by(func.min(GroupInvite.invited_at), AppUser.user_id)
        )
        if not is_manager:
            invites = invites.where(GroupInvite.invited_by_id == viewer.user_id)
        return [
            Waiting(**_named(person).model_dump(), is_declined=is_declined)
            for person, is_declined in db.execute(invites)
        ]

    @staticmethod
    def _mine(db: Session, user: AppUser, playlist_id: int) -> GroupMusic:
        return _music(PlaylistService().get_owned_playlist(db, user_id=user.user_id, playlist_id=playlist_id))

    @staticmethod
    def _propose(db: Session, *, user: AppUser, group: Group, music: GroupMusic) -> None:
        """Without the commit. Proposing again only brings it back to the top."""
        now = datetime.now(UTC)
        if known := db.get(GroupProposal, (group.group_id, music.kind, music.deezer_id)):
            known.proposed_at = now
        else:
            db.add(
                GroupProposal(
                    group_id=group.group_id, **music.model_dump(), proposed_by_id=user.user_id, proposed_at=now
                )
            )
        db.flush()
        for old in db.scalars(_proposed_to(group).offset(MAX_PROPOSED)).all():
            db.delete(old)

    @staticmethod
    def _proposed(db: Session, group: Group, *, viewer: AppUser, people: Seen) -> list[GroupProposed]:
        """Those that the viewer still has to rank, or that wait for a second person."""
        proposals = db.scalars(_proposed_to(group)).all()
        if not proposals:
            return []
        ranked: dict[tuple[str, int], set[int]] = defaultdict(set)
        for user_id, album_id, deezer_playlist_id in db.execute(
            select(Playlist.user_id, Playlist.album_id, Playlist.deezer_playlist_id).where(
                counted_in_group(group.group_id),
                Playlist.placement_progress >= PODIUM_FROM,
                func.coalesce(Playlist.album_id, Playlist.deezer_playlist_id).in_([p.deezer_id for p in proposals]),
            )
        ):
            music = ("album", album_id) if album_id is not None else ("playlist", deezer_playlist_id)
            ranked[music].add(user_id)
        shown = {p.user_id: p for p in people.shown}
        is_manager = viewer.user_id in people.managers
        found = []
        for p in proposals:
            who = ranked[p.kind, p.deezer_id]
            if viewer.user_id in who and len(who) >= FROM:
                continue
            by = shown.get(p.proposed_by_id)
            found.append(
                GroupProposed(
                    **GroupMusic.model_validate(p, from_attributes=True).model_dump(),
                    by=_named(by) if by else None,
                    nb_people=len(who),
                    is_ranked=viewer.user_id in who,
                    can_remove=is_manager or p.proposed_by_id == viewer.user_id,
                )
            )
        return found

    @staticmethod
    def _give_music(db: Session, *, user: AppUser, group: Group) -> int | None:
        """The latest music proposed, unless it is a playlist that no member ranks any more."""
        for proposal in db.scalars(_proposed_to(group)):
            ranking = db.scalar(
                select(Playlist)
                .where(
                    same_music(proposal.kind, proposal.deezer_id),
                    Playlist.nb_tracks > 0,
                    counted_in_group(group.group_id),
                )
                .order_by(Playlist.synced_at.desc(), Playlist.playlist_id)
                .limit(1)
            )
            if ranking:
                return PlaylistService().same_for(db, source=ranking, user_id=user.user_id).playlist_id
            if proposal.kind == "album" and (album := db.get(Album, proposal.deezer_id)) and album.tracks:
                playlist = PlaylistService.without_tracks(album, user_id=user.user_id, deezer_id=album.album_id)
                db.add(playlist)
                db.commit()
                return playlist.playlist_id
        return None

    @staticmethod
    def _rankings(db: Session, group: Group, *, viewer: AppUser, shown: Sequence[AppUser]) -> list[GroupRanked]:
        """What enough of them rank for it to make one, the most shared first."""
        nb_people = func.count()
        # Its owner may have renamed a playlist: the title is mine, or that of someone I may see, before any other.
        example = func.coalesce(
            func.min(Playlist.playlist_id).filter(Playlist.user_id == viewer.user_id),
            func.min(Playlist.playlist_id).filter(Playlist.user_id.in_([p.user_id for p in shown])),
            func.min(Playlist.playlist_id),
        )
        shared = db.execute(
            select(example, nb_people, func.count().filter(Playlist.user_id == viewer.user_id))
            .where(counted_in_group(group.group_id), Playlist.placement_progress >= PODIUM_FROM)
            .group_by(Playlist.album_id, Playlist.deezer_playlist_id)
            .having(nb_people >= FROM)
            .order_by(nb_people.desc(), func.max(Playlist.last_duel_at).desc(), func.min(Playlist.playlist_id))
            .limit(MAX_RANKINGS)
        ).all()
        examples = db.scalars(select(Playlist).where(Playlist.playlist_id.in_([i for i, *_ in shared])))
        by_id = {p.playlist_id: p for p in examples}
        found = [
            GroupRanked(**_music(by_id[i]).model_dump(), nb_people=n, is_ranked=mine > 0)
            for i, n, mine in shared
            if i in by_id
        ]
        count = TogetherService().nb_people_of_group
        for music in found:
            if music.kind == "playlist":
                music.nb_people = count(db, group_id=group.group_id, kind=music.kind, deezer_id=music.deezer_id)
        return sorted((music for music in found if music.nb_people >= FROM), key=lambda music: -music.nb_people)

    @staticmethod
    def _covers(db: Session, groups: Sequence[Group]) -> dict[int, list[str]]:
        """Of what they share the most. Whether the versions of a playlist are close enough is checked on its page."""
        nb_people = func.count()
        ids: dict[int, list[int]] = defaultdict(list)
        for group_id, playlist_id in db.execute(
            select(GroupMember.group_id, func.min(Playlist.playlist_id))
            .join(AppUser, AppUser.user_id == GroupMember.user_id)
            .join(Playlist, Playlist.user_id == GroupMember.user_id)
            .where(GroupMember.group_id.in_([g.group_id for g in groups]), *COUNTED)
            .group_by(GroupMember.group_id, Playlist.album_id, Playlist.deezer_playlist_id)
            .having(nb_people >= FROM)
            .order_by(nb_people.desc(), func.max(Playlist.last_duel_at).desc(), func.min(Playlist.playlist_id))
        ):
            if len(ids[group_id]) < MAX_COVERS:
                ids[group_id].append(playlist_id)
        wanted = {i for some in ids.values() for i in some}
        covers = {}
        for playlist in db.scalars(select(Playlist).where(Playlist.playlist_id.in_(wanted))):
            music = _music(playlist)
            covers[playlist.playlist_id] = music.picture_big or music.picture_med
        found = {group_id: [url for i in some if (url := covers.get(i))] for group_id, some in ids.items()}
        return defaultdict(list, found)

    @staticmethod
    def _to_rank(db: Session, user: AppUser, groups: Sequence[Group]) -> dict[int, list[GroupMusic]]:
        proposals = db.scalars(
            select(GroupProposal)
            .where(GroupProposal.group_id.in_([g.group_id for g in groups]))
            .order_by(GroupProposal.proposed_at.desc(), GroupProposal.deezer_id)
        ).all()
        ranked = {
            ("album", album_id) if album_id is not None else ("playlist", deezer_playlist_id)
            for album_id, deezer_playlist_id in db.execute(
                select(Playlist.album_id, Playlist.deezer_playlist_id).where(
                    Playlist.user_id == user.user_id,
                    Playlist.is_hidden.is_(False),
                    Playlist.placement_progress >= PODIUM_FROM,
                    func.coalesce(Playlist.album_id, Playlist.deezer_playlist_id).in_({p.deezer_id for p in proposals}),
                )
            )
        }
        found: dict[int, list[GroupMusic]] = defaultdict(list)
        for p in proposals:
            if (p.kind, p.deezer_id) not in ranked:
                found[p.group_id].append(GroupMusic.model_validate(p, from_attributes=True))
        return found

    def _cards(self, db: Session, viewer: AppUser, groups: Sequence[Group]) -> list[GroupCard]:
        people = self._people(db, viewer, groups)
        return [_card(g, people[g.group_id]) for g in groups]

    @staticmethod
    def _people(db: Session, viewer: AppUser | None, groups: Iterable[Group]) -> dict[int, Seen]:
        """
        A member knows the others. To anyone else, those with a closed profile are only a number, and so are guests.
        Nobody ever sees someone they blocked, or who blocked them.
        """
        people: dict[int, Seen] = defaultdict(lambda: Seen([], [], set()))
        ids = [g.group_id for g in groups]
        if not ids:
            return people
        may_see = open_to(viewer) if viewer else open_to_everyone()
        blocked = AppUser.user_id.in_(blocked_with(viewer.user_id)) if viewer else false()
        rows = db.execute(
            select(GroupMember.group_id, AppUser, may_see, blocked, GroupMember.is_manager)
            .join(AppUser, AppUser.user_id == GroupMember.user_id)
            .where(GroupMember.group_id.in_(ids), GroupMember.removed_at.is_(None), AppUser.is_active)
            .order_by(GroupMember.joined_at, GroupMember.user_id)
        ).all()
        mine = {group_id for group_id, person, *_ in rows if viewer and person.user_id == viewer.user_id}
        for group_id, person, is_open, is_blocked, is_manager in rows:
            people[group_id].everyone.append(person)
            if is_manager:
                people[group_id].named.add(person.user_id)
            if (is_open or group_id in mine) and not is_blocked:
                people[group_id].shown.append(person)
        return people


def weight_of(place: int, moved: int) -> float:
    """How much there is to tell about a song that won or lost places: more of them, and closer to the top."""
    return abs(moved) * (1 + 2 / place)


def telling_moves(ranking: Sequence[tuple[Track, int]]) -> list[tuple[Track, int, int]]:
    """
    What changed the most in a ranking: three songs, each with its place and its places won, best first. If fewer
    moved, the first ones that stayed come with them. Empty when no move says anything.
    """
    moves = [(track, place, moved) for place, (track, moved) in enumerate(ranking, start=1)]
    if all(weight_of(place, moved) < TELLS for _, place, moved in moves):
        return []
    # The sort keeps the order of the ranking between two that weigh the same.
    return sorted(sorted(moves, key=lambda m: -weight_of(*m[1:]))[:MOVES], key=lambda m: m[1])


def _named(person: AppUser) -> UserSummary:
    summary = UserSummary.model_validate(person)
    return summary.model_copy(update={"username": say("Guest", spoken())}) if person.is_guest else summary


def _proposed_to(group: Group) -> Select[tuple[GroupProposal]]:
    """The latest first."""
    return (
        select(GroupProposal)
        .where(GroupProposal.group_id == group.group_id)
        .order_by(GroupProposal.proposed_at.desc(), GroupProposal.deezer_id)
    )


def _music(source: Playlist) -> GroupMusic:
    music = GroupMusic.model_validate(source, from_attributes=True)
    if source.cover_url:
        # A cover that someone chose is theirs, and goes with their ranking.
        music.picture_med, music.picture_big = source.own_picture_med, source.own_picture_big
    return music


def _card(group: Group, people: Seen) -> GroupCard:
    return GroupCard(
        code=group.code,
        name=group.name,
        is_open=group.is_open,
        people=[_named(p) for p in people.shown[:MAX_FACES]],
        nb_people=len(people.everyone),
    )
