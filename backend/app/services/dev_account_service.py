from __future__ import annotations

import random
import threading
from collections.abc import Set
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from itertools import combinations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_password_hash
from app.models.app_user import AppUser, has_username
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.services.auth_service import new_username, token_of
from app.services.demo_service import DemoDeezer
from app.services.friend_service import FriendService
from app.services.matchup_service import MatchupService
from app.services.playlist_service import PlaylistService
from app.services.sharing_service import SharingService
from app.services.user_service import delete_users

# A reserved domain (RFC 2606) that sign-up and sign-in reject: only the test mode opens these accounts.
TEST_EMAIL_DOMAIN = "test.invalid"
# Asked by the settings, to change or delete the account.
TEST_PASSWORD = "password"


@dataclass(frozen=True)
class DevList:
    link: str
    # How many duels each track plays, with each person who ranks the list.
    rounds: int
    shared_with: tuple[str, ...] = ()


@dataclass(frozen=True)
class DevAccount:
    username: str
    # What is imported, the latest last.
    lists: tuple[DevList, ...]
    visibility: str = "public"

    @property
    def email(self) -> str:
        return f"{self.username.lower()}@{TEST_EMAIL_DOMAIN}"


TOP_FRANCE = "https://www.deezer.com/playlist/1109890291"
TOP_WORLDWIDE = "https://www.deezer.com/playlist/3155776842"
RANDOM_ACCESS_MEMORIES = "https://www.deezer.com/album/6575789"
DISCOVERY = "https://www.deezer.com/album/302127"
THRILLER = "https://www.deezer.com/album/96126"
BROL = "https://www.deezer.com/album/71730882"
NEVERMIND = "https://www.deezer.com/album/1262014"
FUTURE_NOSTALGIA = "https://www.deezer.com/album/182811182"
AM = "https://www.deezer.com/album/6899610"

# The only ones with a button: the others are people to meet.
WITH_BUTTON = ("Alice", "Bob")

# Lists at every stage: well ranked, barely started, untouched, shared. Five people rank Random Access Memories in
# public, enough for its common scores; the other albums do not have enough.
TEST_ACCOUNTS = {
    account.username: account
    for account in (
        DevAccount(
            "Alice",
            (
                DevList(TOP_FRANCE, 1),
                DevList(THRILLER, 0),
                DevList(BROL, 2),
                # The third ranking far enough: it opens her final.
                DevList(NEVERMIND, 3),
                DevList(RANDOM_ACCESS_MEMORIES, 8),
            ),
        ),
        DevAccount("Bob", (DevList(TOP_WORLDWIDE, 1), DevList(NEVERMIND, 3), DevList(RANDOM_ACCESS_MEMORIES, 6))),
        # Friends of both.
        DevAccount("Chloe", (DevList(TOP_FRANCE, 1), DevList(BROL, 4), DevList(RANDOM_ACCESS_MEMORIES, 5))),
        DevAccount(
            "David",
            (
                DevList(NEVERMIND, 4),
                DevList(RANDOM_ACCESS_MEMORIES, 6),
                DevList(DISCOVERY, 2, shared_with=("Alice", "Bob")),
            ),
        ),
        DevAccount("Emma", (DevList(FUTURE_NOSTALGIA, 2), DevList(BROL, 3), DevList(THRILLER, 5)), "friends"),
        # Strangers: one is suggested, as a friend of Chloe, the other is found by her exact name only.
        DevAccount("Felix", (DevList(TOP_WORLDWIDE, 1), DevList(AM, 3), DevList(RANDOM_ACCESS_MEMORIES, 5))),
        DevAccount("Grace", (DevList(NEVERMIND, 3), DevList(THRILLER, 4)), "private"),
    )
}
FRIENDS = (*combinations(("Alice", "Bob", "Chloe", "David", "Emma"), 2), ("Chloe", "Felix"))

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
                try:
                    for name in TEST_ACCOUNTS:
                        if name in missing:
                            ids[name] = self._create(db, TEST_ACCOUNTS[name])
                    for pair in FRIENDS:
                        if missing & {*pair}:
                            self._befriend(db, *(ids[name] for name in pair))
                    self._fill(db, ids, missing, deezer=deezer)
                except Exception:
                    # Without Deezer, no half-made account: the next click starts again.
                    db.rollback()
                    delete_users(db, [ids[name] for name in missing if name in ids])
                    db.commit()
                    raise
        return token_of(db.get(AppUser, ids[username]))

    @staticmethod
    def _create(db: Session, account: DevAccount) -> int:
        # Taken if the account before this one got another email address in the settings.
        taken = db.scalar(select(AppUser.user_id).where(has_username(account.username)))
        user = AppUser(
            username=new_username(db) if taken else account.username,
            email=account.email,
            password_hash=get_password_hash(TEST_PASSWORD),
            is_active=True,
            visibility=account.visibility,
        )
        db.add(user)
        db.commit()
        return user.user_id

    @staticmethod
    def _befriend(db: Session, first_id: int, second_id: int) -> None:
        FriendService().request(db, user_id=first_id, username=db.get(AppUser, second_id).username)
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
        # Half of the taste is common to everyone: people agree on some tracks only.
        taste = {
            (name, track_id): random.Random(f"{track_id}").gauss() + random.Random(f"{name} {track_id}").gauss()
            for name in players
            for track_id in track_ids
        }
        order = random.Random(f"{' '.join(players)} {source.link}")
        # One round a day, up to yesterday: duels of today would make the app say that the dose is done.
        first_duel = datetime.now(UTC) - timedelta(days=source.rounds)
        played: list[tuple[int, datetime]] = []
        for day in range(source.rounds):
            moment = first_duel + timedelta(days=day)
            for name, user_id in players.items():
                order.shuffle(track_ids)
                for a_id, b_id in zip(track_ids[::2], track_ids[1::2], strict=False):
                    comparison = MatchupService().submit_result(
                        db,
                        user_id=user_id,
                        playlist_id=playlist_id,
                        track_a_id=a_id,
                        track_b_id=b_id,
                        result=_answer(taste[name, a_id] - taste[name, b_id]),
                    )
                    played.append((comparison.comparison_id, moment))
                    moment += timedelta(seconds=10)
        for comparison_id, moment in played:
            db.get(Comparison, comparison_id).created_at = moment
        playlist.created_at = first_duel - timedelta(minutes=5)
        playlist.period_started_at = first_duel
        db.commit()


def _answer(preference: float) -> str:
    if abs(preference) < 0.2:
        return "D"
    return ("A" if preference > 0 else "B") + ("+" if abs(preference) > 2 else "")
