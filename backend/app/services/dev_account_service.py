from __future__ import annotations

import math
import random
import threading
from collections.abc import Iterator, Set
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from itertools import combinations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.ranking import RECORDS
from app.core.security import get_password_hash
from app.core.skins import CLASSIC
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.services import activity_service, figures_service
from app.services.auth_service import token_of
from app.services.demo_service import DemoDeezer
from app.services.final_service import FinalService
from app.services.friend_service import FriendService
from app.services.matchup_service import SKIPPED, MatchupService
from app.services.playlist_service import PlaylistService
from app.services.sharing_service import SharingService
from app.services.skin_service import SkinService
from app.services.user_service import delete_users

# A reserved domain (RFC 2606) that sign-up and sign-in reject: only the test mode opens these accounts.
TEST_EMAIL_DOMAIN = "test.invalid"
# Asked by the settings, to change or delete the account.
TEST_PASSWORD = "password"


GOLD, PLATINUM, DIAMOND = (RECORDS[record] for record in ("gold", "platinum", "diamond"))


@dataclass(frozen=True)
class DevList:
    link: str
    # How many duels every track plays at least, with each person who ranks the list.
    rounds: int
    shared_with: tuple[str, ...] = ()
    hidden: bool = False


@dataclass(frozen=True)
class DevAccount:
    username: str
    # What is imported, the latest last.
    lists: tuple[DevList, ...] = ()
    # How close their taste is to the one of Alice: 1 is the same, 0 has nothing to do with it, -1 is the opposite.
    like_alice: float = 0.0
    visibility: str = "public"
    # Whether they played their final to its end.
    final: bool = False
    # What their records wear, among the skins they earn whatever the albums are: one they lack stops the creation.
    # None: they never opened their collection, all is new there.
    skin: str | None = CLASSIC

    @property
    def email(self) -> str:
        return f"{self.username.lower().replace(' ', '-')}@{TEST_EMAIL_DOMAIN}"


TOP_FRANCE = "https://www.deezer.com/playlist/1109890291"
TOP_WORLDWIDE = "https://www.deezer.com/playlist/3155776842"
ABBEY_ROAD = "https://www.deezer.com/album/12047952"
AM = "https://www.deezer.com/album/6899610"
BACK_TO_BLACK = "https://www.deezer.com/album/217795"
BROL = "https://www.deezer.com/album/71730882"
DISCOVERY = "https://www.deezer.com/album/302127"
FUTURE_NOSTALGIA = "https://www.deezer.com/album/182811182"
HIT_ME_HARD_AND_SOFT = "https://www.deezer.com/album/586786102"
HOMEWORK = "https://www.deezer.com/album/301775"
ILLMATIC = "https://www.deezer.com/album/7654077"
MELODRAMA = "https://www.deezer.com/album/42886601"
NEVERMIND = "https://www.deezer.com/album/1262014"
RANDOM_ACCESS_MEMORIES = "https://www.deezer.com/album/6575789"
THRILLER = "https://www.deezer.com/album/96126"

# The only ones with a button: the others are people to meet.
WITH_BUTTON = ("Alice", "Bob")

# Alice has been there for long: every record, a final, many friends, one for each degree of compatibility. Bob is at an
# earlier stage: a few records, a final to play, a collection to open. Enough people rank Random Access Memories and
# Thriller in public for their common scores; the other albums do not have enough.
TEST_ACCOUNTS = {
    account.username: account
    for account in (
        DevAccount(
            "Alice",
            (
                DevList(RANDOM_ACCESS_MEMORIES, DIAMOND),
                DevList(DISCOVERY, PLATINUM),
                DevList(BACK_TO_BLACK, PLATINUM),
                DevList(HOMEWORK, GOLD),
                DevList(THRILLER, GOLD),
                DevList(NEVERMIND, GOLD),
                DevList(AM, GOLD),
                DevList(FUTURE_NOSTALGIA, GOLD),
                DevList(TOP_FRANCE, 2),
                DevList(BROL, 2),
                DevList(MELODRAMA, 2, hidden=True),
                DevList(HIT_ME_HARD_AND_SOFT, 0),
            ),
            like_alice=1,
            final=True,
            skin="gem",
        ),
        DevAccount(
            "Bob",
            (
                DevList(TOP_WORLDWIDE, 1),
                DevList(BROL, 0),
                DevList(THRILLER, 3),
                DevList(NEVERMIND, GOLD),
                DevList(RANDOM_ACCESS_MEMORIES, 8),
            ),
            like_alice=-0.75,
            skin=None,
        ),
        # Friends of both.
        DevAccount(
            "Chloe",
            (
                DevList(TOP_FRANCE, 2),
                DevList(THRILLER, GOLD),
                DevList(FUTURE_NOSTALGIA, GOLD),
                DevList(DISCOVERY, GOLD),
                DevList(RANDOM_ACCESS_MEMORIES, PLATINUM),
            ),
            like_alice=0.92,
            final=True,
            skin="glass",
        ),
        DevAccount(
            "David",
            (
                DevList(BACK_TO_BLACK, GOLD),
                DevList(NEVERMIND, 4),
                DevList(RANDOM_ACCESS_MEMORIES, 6),
                DevList(ABBEY_ROAD, 2, shared_with=("Alice", "Bob")),
            ),
            like_alice=0.8,
            skin="doughnut",
        ),
        DevAccount(
            "Emma",
            (DevList(BROL, 3), DevList(FUTURE_NOSTALGIA, GOLD), DevList(THRILLER, GOLD), DevList(AM, GOLD)),
            like_alice=0.45,
            visibility="friends",
            skin="jellyfish",
        ),
        # Friends of Alice only.
        DevAccount("Hugo", (DevList(RANDOM_ACCESS_MEMORIES, GOLD), DevList(AM, GOLD), DevList(HOMEWORK, GOLD))),
        DevAccount("Ines", (DevList(RANDOM_ACCESS_MEMORIES, 2),), like_alice=0.6),  # too little to be sure
        DevAccount("Jules"),  # just arrived
        DevAccount("Karim", (DevList(THRILLER, 3),), visibility="private"),
        DevAccount(
            "Lena", (DevList(BACK_TO_BLACK, 4), DevList(RANDOM_ACCESS_MEMORIES, 3)), like_alice=0.7, skin="heart"
        ),
        DevAccount("Marius", (DevList(ILLMATIC, GOLD), DevList(TOP_WORLDWIDE, 1))),  # nothing in common
        DevAccount("Maximilien Rochefort", (DevList(DISCOVERY, 4), DevList(RANDOM_ACCESS_MEMORIES, 3))),
        # Another one for Bob, whose taste is close to his.
        DevAccount("Nora", (DevList(THRILLER, 4), DevList(RANDOM_ACCESS_MEMORIES, GOLD)), like_alice=-0.9),
        # Friends of friends.
        DevAccount("Felix", (DevList(AM, 3), DevList(THRILLER, 4), DevList(RANDOM_ACCESS_MEMORIES, GOLD))),
        DevAccount("Sacha", (DevList(BROL, 3),)),
        # Strangers with the same taste as Alice.
        DevAccount("Oscar", (DevList(DISCOVERY, GOLD), DevList(RANDOM_ACCESS_MEMORIES, GOLD)), like_alice=0.95),
        DevAccount("Tess", (DevList(BACK_TO_BLACK, GOLD), DevList(RANDOM_ACCESS_MEMORIES, 4)), like_alice=0.85),
        # A stranger found by her exact name only.
        DevAccount("Grace", (DevList(NEVERMIND, 3),), visibility="private"),
        # Requests without an answer.
        DevAccount("Paola", (DevList(FUTURE_NOSTALGIA, 3),), like_alice=0.5),
        DevAccount("Quentin"),
        DevAccount("Rose", (DevList(HIT_ME_HARD_AND_SOFT, 3),)),
    )
}
FRIENDS = (
    *combinations(("Alice", "Bob", "Chloe", "David", "Emma"), 2),
    *(("Alice", name) for name in ("Hugo", "Ines", "Jules", "Karim", "Lena", "Marius")),
    ("Alice", "Maximilien Rochefort"),
    ("Alice", "Nora"),
    ("Bob", "Nora"),
    ("Chloe", "Felix"),
    ("David", "Felix"),
    ("Emma", "Sacha"),
)
# Who asks, then who has not answered.
REQUESTS = (("Paola", "Alice"), ("Quentin", "Alice"), ("Alice", "Rose"), ("Tess", "Bob"))

# Two clicks at once must not create the accounts twice. Development runs a single process.
_creating = threading.Lock()


class DevAccountService:
    """The test accounts, to sign in to with one click while developing. Created when the database lacks them."""

    @staticmethod
    def names() -> list[str]:
        return list(WITH_BUTTON) if get_settings().test_mode else []

    def sign_in(self, db: Session, *, username: str, deezer: DemoDeezer) -> str:
        """Creates the missing accounts first, with their friends and duels. Returns a token."""
        if username not in self.names():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test account not found")
        with _creating:
            emails = {account.email: name for name, account in TEST_ACCOUNTS.items()}
            known = db.execute(select(AppUser.email, AppUser.user_id).where(AppUser.email.in_(emails)))
            ids = {emails[email]: user_id for email, user_id in known}
            missing = TEST_ACCOUNTS.keys() - ids.keys()
            if missing:
                # The same for all: hashing is slow on purpose.
                password_hash = get_password_hash(TEST_PASSWORD)
                try:
                    for name in TEST_ACCOUNTS:
                        if name in missing:
                            ids[name] = self._create(db, TEST_ACCOUNTS[name], password_hash)
                    for pair in FRIENDS:
                        if missing & {*pair}:
                            self._befriend(db, *(ids[name] for name in pair))
                    for asking, asked in REQUESTS:
                        if missing & {asking, asked}:
                            self._ask(db, ids[asking], ids[asked])
                    self._fill(db, ids, missing, deezer=deezer)
                    for name in TEST_ACCOUNTS:
                        if name in missing:
                            self._reward(db, TEST_ACCOUNTS[name], user_id=ids[name])
                except Exception:
                    # Without Deezer, no half-made account: the next click starts again.
                    db.rollback()
                    delete_users(db, [ids[name] for name in missing if name in ids])
                    db.commit()
                    raise
        return token_of(db.get(AppUser, ids[username]))

    @staticmethod
    def _create(db: Session, account: DevAccount, password_hash: str) -> int:
        user = AppUser(
            username=account.username,
            email=account.email,
            password_hash=password_hash,
            is_active=True,
            visibility=account.visibility,
        )
        db.add(user)
        db.commit()
        return user.user_id

    @staticmethod
    def _ask(db: Session, asking_id: int, asked_id: int) -> None:
        FriendService().request(db, user=db.get(AppUser, asking_id), code=db.get(AppUser, asked_id).code)

    def _befriend(self, db: Session, first_id: int, second_id: int) -> None:
        self._ask(db, first_id, second_id)
        FriendService().accept(db, user_id=second_id, other_id=first_id)

    def _fill(self, db: Session, ids: dict[str, int], new: Set[str], *, deezer: DemoDeezer) -> None:
        """The lists of the new accounts, and their place in those that others share with them."""
        for name, account in TEST_ACCOUNTS.items():
            for source in account.lists:
                members = [m for m in source.shared_with if name in new or m in new]
                if name not in new and not members:
                    continue
                # One that exists already comes back as it is.
                result = PlaylistService().import_from_deezer(
                    db, user_id=ids[name], link=source.link, overwrite=False, deezer=deezer
                )
                playlist = result.playlist
                playlist.is_hidden = source.hidden
                figures_service.recount(db, Playlist.playlist_id == playlist.playlist_id)
                db.commit()
                for member in members:
                    SharingService().add_member(
                        db, user_id=ids[name], playlist_id=playlist.playlist_id, member_id=ids[member]
                    )
                if result.status == "imported":
                    self._play(db, {n: ids[n] for n in (name, *members)}, playlist=playlist, source=source)

    @staticmethod
    def _play(db: Session, players: dict[str, int], *, playlist: Playlist, source: DevList) -> None:
        """Plays real duels, so that everything computed from them is right. Always the same ones for a given list."""
        if not source.rounds:
            return
        playlist_id = playlist.playlist_id
        track_ids = list(
            db.scalars(
                select(PlaylistTrack.track_id)
                .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
                .order_by(PlaylistTrack.position)
            )
        )
        order = random.Random(f"{' '.join(players)} {source.link}")
        # One round a day, up to yesterday: duels of today would make the app say that the dose is done.
        first_duel = datetime.now(UTC) - timedelta(days=source.rounds)
        played: list[tuple[int, datetime]] = []
        for name, user_id in players.items():
            taste = {track_id: _taste(TEST_ACCOUNTS[name], track_id) for track_id in track_ids}
            for number, (a_id, b_id) in enumerate(_pairs(track_ids, source.rounds, order)):
                day, rank = divmod(2 * number, len(track_ids))
                saved = MatchupService().submit_result(
                    db,
                    user_id=user_id,
                    playlist_id=playlist_id,
                    track_a_id=a_id,
                    track_b_id=b_id,
                    result=_answer(taste[a_id] - taste[b_id], order),
                )
                played.append((saved.comparison.comparison_id, first_duel + timedelta(days=day, seconds=5 * rank)))
        for comparison_id, moment in played:
            comparison = db.get(Comparison, comparison_id)
            comparison.created_at = moment
            if comparison.result != SKIPPED:
                activity_service.played(db, user_id=comparison.user_id, duels=-1)
                activity_service.played(db, user_id=comparison.user_id, day=activity_service.day_of(moment))
        playlist.created_at = first_duel - timedelta(minutes=5)
        playlist.period_started_at = first_duel
        db.commit()

    @staticmethod
    def _reward(db: Session, account: DevAccount, *, user_id: int) -> None:
        """Their skins, as if they had opened their collection, then their final, whose skin is still to discover."""
        user = db.get(AppUser, user_id)
        if account.skin:
            SkinService().collection(db, user=user)
            SkinService().mark_seen(db, user=user)
            SkinService().choose(db, user=user, skin=account.skin)
        if not account.final:
            return
        order = random.Random(account.username)
        final = FinalService().load(db, user_id=user_id)
        while final.is_open and not final.is_decided:
            a_id, b_id = final.choose_duel(order)
            result = _answer(_taste(account, a_id) - _taste(account, b_id), order)
            saved = FinalService().submit_result(db, user_id=user_id, track_a_id=a_id, track_b_id=b_id, result=result)
            final = saved.final


def _taste(account: DevAccount, track_id: int) -> float:
    """How much someone loves a track. Always the same."""
    like_alice = account.like_alice
    own = math.sqrt(1 - like_alice**2) * random.Random(f"{account.username} {track_id}").gauss()
    return math.sqrt(2) * (like_alice * random.Random(f"{track_id}").gauss() + own)


def _pairs(track_ids: list[int], rounds: int, order: random.Random) -> Iterator[tuple[int, int]]:
    """Duels between the tracks that played least, until each one has played ``rounds`` of them."""
    played = dict.fromkeys(track_ids, 0)
    while min(played.values()) < rounds:
        pair = sorted(track_ids, key=lambda t: (played[t], order.random()))[:2]
        for track_id in pair:
            played[track_id] += 1
        yield pair[0], pair[1]


def _answer(preference: float, mood: random.Random) -> str:
    # Nobody always answers the same: without it, two close tastes would look identical.
    preference += mood.gauss(0, 0.8)
    if abs(preference) < 0.2:
        return "D"
    return ("A" if preference > 0 else "B") + ("+" if abs(preference) > 2 else "")
