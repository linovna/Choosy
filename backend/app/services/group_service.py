"""Groups: people, friends or not, whose rankings of the same music make one. The rules are in docs/social-rules.md."""

import secrets
from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import and_, false, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.language import say, spoken
from app.core.names import closeness, plain
from app.core.ranking import PODIUM_FROM
from app.models.activity import Activity
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.group import Group, GroupMember
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.groups import (
    GroupCard,
    GroupJoined,
    GroupMusic,
    GroupPage,
    GroupPreview,
    GroupRanked,
    GroupRequest,
    GroupUpdate,
    Member,
    Voice,
)
from app.schemas.home import ActiveGroup, MovingTrack
from app.schemas.playlists import Kind
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic
from app.services.access import counted_in_group, group_listed_to, member_of, open_to
from app.services.demo_service import INVITED_GUEST_TTL, clean_up, new_guest
from app.services.friend_service import blocked_with
from app.services.matchup_service import SKIPPED
from app.services.playlist_service import PlaylistService, same_music
from app.services.together_service import FROM, MOST_PEOPLE, Together, TogetherHistory, TogetherService
from app.services.user_service import end_empty_groups

MAX_FACES = 5
MAX_FOUND = 24
MAX_RANKINGS = 60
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
    def create(self, db: Session, *, user: AppUser, wanted: GroupRequest) -> GroupPage:
        group = Group(
            code=secrets.token_urlsafe(9), name=wanted.name, plain_name=plain(wanted.name), is_open=wanted.is_open
        )
        if wanted.playlist_id is not None:
            music = PlaylistService().get_owned_playlist(db, user_id=user.user_id, playlist_id=wanted.playlist_id)
            for column, value in _music(music).model_dump().items():
                setattr(group, column, value)
        db.add(group)
        db.flush()
        db.add(GroupMember(group_id=group.group_id, user_id=user.user_id, joined_at=datetime.now(UTC), is_manager=True))
        db.commit()
        return self.page(db, viewer=user, code=group.code)

    def read(self, db: Session, *, code: str) -> Group:
        """Its address is enough to open a group, listed or not."""
        group = db.scalar(select(Group).where(Group.code == code))
        if not group:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This group doesn't exist any more")
        return group

    def list_mine(self, db: Session, *, user: AppUser) -> list[GroupCard]:
        groups = db.scalars(select(Group).where(member_of(user.user_id)).order_by(Group.group_id.desc()))
        return self._cards(db, user, groups.all())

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
        )
        close = [(near, -group_id) for group_id, name in names if (near := closeness(typed, name)) is not None]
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
        found = [g for g in groups if counts.get(g.group_id, 0) >= FROM and _is_about(g, kind, deezer_id)]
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
                or_(
                    Group.kind.is_(None),
                    and_(Group.kind == "album", Group.deezer_id == Playlist.album_id),
                    and_(Group.kind == "playlist", Group.deezer_id == Playlist.deezer_playlist_id),
                ),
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
            music=card.music or _music(example),
            moves=[
                MovingTrack(track=TrackPublic.model_validate(t), place=place, moved=moved) for t, place, moved in moves
            ],
            players=[_named(shown[i]) for i in others if i in shown],
        )

    def preview(self, db: Session, *, code: str) -> GroupPreview:
        """For someone signed out: of the people, only those whom anyone may see."""
        group = self.read(db, code=code)
        people = self._people(db, None, [group])[group.group_id]
        return GroupPreview(**_card(group, people).model_dump(), is_full=len(people.everyone) >= MOST_PEOPLE)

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
            rankings=[] if group.kind else self._rankings(db, group, viewer=viewer, shown=people.shown),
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

    def join(self, db: Session, *, user: AppUser, code: str) -> GroupJoined:
        """From now on, their rankings count in it. In a group about one music, they have it to rank."""
        group = self.read(db, code=code)
        # Two people at once must not both take the last place.
        db.scalar(select(Group.group_id).where(Group.group_id == group.group_id).with_for_update())
        known = db.get(GroupMember, (group.group_id, user.user_id))
        if known and known.removed_at:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can't join this group")
        if not known:
            nb_people = db.scalar(
                select(func.count()).where(GroupMember.group_id == group.group_id, GroupMember.removed_at.is_(None))
            )
            if nb_people >= MOST_PEOPLE:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This group is full")
            db.add(GroupMember(group_id=group.group_id, user_id=user.user_id, joined_at=datetime.now(UTC)))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()  # pressed twice
        return GroupJoined(playlist_id=self._give_music(db, user=user, group=self.read(db, code=code)))

    def join_as_guest(self, db: Session, *, code: str) -> GroupJoined:
        """For someone signed out, who creates an account later if they want."""
        self.read(db, code=code)
        clean_up(db)
        user, access_token = new_guest(db, ttl=INVITED_GUEST_TTL)
        joined = self.join(db, user=user, code=code)
        return GroupJoined(playlist_id=joined.playlist_id, access_token=access_token)

    def leave(self, db: Session, *, user: AppUser, code: str) -> None:
        """Their duels leave the ranking too, its past included."""
        group = self.read(db, code=code)
        # The last two may leave at once: the second must see that nobody is left.
        db.scalar(select(Group.group_id).where(Group.group_id == group.group_id).with_for_update())
        member = db.get(GroupMember, (group.group_id, user.user_id))
        if member and not member.removed_at:
            db.delete(member)
            db.flush()
            end_empty_groups(db, [group.group_id])
            db.commit()

    def remove(self, db: Session, *, user: AppUser, code: str, member_id: int) -> GroupPage:
        """They are not told, and the link no longer lets them in."""
        group, _ = self._managed(db, user=user, code=code)
        if member_id == user.user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Leave the group instead")
        if member := db.get(GroupMember, (group.group_id, member_id)):
            member.removed_at = datetime.now(UTC)
            member.is_manager = False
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
        group = self._about(db, code=code, kind=kind, deezer_id=deezer_id)
        found = TogetherService().get_of_group(db, group_id=group.group_id, kind=kind, deezer_id=deezer_id)
        counted = {p.user_id for p in found.people}
        shown = self._people(db, viewer, [group])[group.group_id].shown
        return found, [Voice(**_named(p).model_dump(), is_guest=p.is_guest) for p in shown if p.user_id in counted]

    def history(self, db: Session, *, code: str, kind: Kind, deezer_id: int) -> TogetherHistory:
        group = self._about(db, code=code, kind=kind, deezer_id=deezer_id)
        return TogetherService().history_of_group(db, group_id=group.group_id, kind=kind, deezer_id=deezer_id)

    def _about(self, db: Session, *, code: str, kind: Kind, deezer_id: int) -> Group:
        """Its members agreed to count in what the group is about, and in nothing else."""
        group = self.read(db, code=code)
        if not _is_about(group, kind, deezer_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This group doesn't rank this music")
        return group

    def _managed(self, db: Session, *, user: AppUser, code: str) -> tuple[Group, Seen]:
        group = self.read(db, code=code)
        people = self._people(db, user, [group])[group.group_id]
        if user.user_id not in people.managers:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only a manager of the group can do this")
        return group, people

    @staticmethod
    def _give_music(db: Session, *, user: AppUser, group: Group) -> int | None:
        if not group.kind:
            return None
        ranking = db.scalar(
            select(Playlist)
            .where(
                same_music(group.kind, group.deezer_id),
                Playlist.nb_tracks > 0,
                (Playlist.user_id == user.user_id) | counted_in_group(group.group_id),
            )
            .order_by((Playlist.user_id == user.user_id).desc(), Playlist.synced_at.desc(), Playlist.playlist_id)
            .limit(1)
        )
        # Nobody ranks it any more: they can still import it.
        return ranking and PlaylistService().same_for(db, source=ranking, user_id=user.user_id).playlist_id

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
            select(example, nb_people)
            .where(counted_in_group(group.group_id), Playlist.placement_progress >= PODIUM_FROM)
            .group_by(Playlist.album_id, Playlist.deezer_playlist_id)
            .having(nb_people >= FROM)
            .order_by(nb_people.desc(), func.max(Playlist.last_duel_at).desc(), func.min(Playlist.playlist_id))
            .limit(MAX_RANKINGS)
        ).all()
        examples = db.scalars(select(Playlist).where(Playlist.playlist_id.in_([i for i, _ in shared])))
        by_id = {p.playlist_id: p for p in examples}
        found = [GroupRanked(**_music(by_id[i]).model_dump(), nb_people=n) for i, n in shared if i in by_id]
        count = TogetherService().nb_people_of_group
        for music in found:
            if music.kind == "playlist":
                music.nb_people = count(db, group_id=group.group_id, kind=music.kind, deezer_id=music.deezer_id)
        return sorted((music for music in found if music.nb_people >= FROM), key=lambda music: -music.nb_people)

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
        may_see = open_to(viewer) if viewer else (AppUser.visibility == "public") & AppUser.is_guest.is_(False)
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


def _is_about(group: Group, kind: Kind, deezer_id: int) -> bool:
    return not group.kind or (group.kind, group.deezer_id) == (kind, deezer_id)


def _music(source: Playlist | Group) -> GroupMusic:
    music = GroupMusic.model_validate(source, from_attributes=True)
    if isinstance(source, Playlist) and source.cover_url:
        # A cover that someone chose is theirs, and goes with their ranking.
        music.picture_med, music.picture_big = source.own_picture_med, source.own_picture_big
    return music


def _card(group: Group, people: Seen) -> GroupCard:
    return GroupCard(
        code=group.code,
        name=group.name,
        is_open=group.is_open,
        music=_music(group) if group.kind else None,
        people=[_named(p) for p in people.shown[:MAX_FACES]],
        nb_people=len(people.everyone),
    )
