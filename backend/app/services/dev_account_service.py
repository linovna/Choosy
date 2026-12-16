from __future__ import annotations

import random
import threading
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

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
from app.services.user_service import delete_users

# A reserved domain (RFC 2606) that sign-up and sign-in reject: only the test mode opens these accounts.
TEST_EMAIL_DOMAIN = "test.invalid"
# Asked by the settings, to change or delete the account.
TEST_PASSWORD = "password"


@dataclass(frozen=True)
class DevAccount:
    username: str
    # What is imported, the latest last, with how many duels each track plays.
    lists: tuple[tuple[str, int], ...]

    @property
    def email(self) -> str:
        return f"{self.username.lower()}@{TEST_EMAIL_DOMAIN}"


# One album in common, to compare. Lists at every stage: well ranked, barely started, untouched.
TEST_ACCOUNTS = {
    account.username: account
    for account in (
        DevAccount(
            "Alice",
            (
                ("https://www.deezer.com/playlist/1109890291", 1),  # Top France
                ("https://www.deezer.com/album/96126", 0),  # Thriller
                ("https://www.deezer.com/album/71730882", 2),  # Brol
                ("https://www.deezer.com/album/6575789", 8),  # Random Access Memories
            ),
        ),
        DevAccount(
            "Bob",
            (
                ("https://www.deezer.com/playlist/3155776842", 1),  # Top Worldwide
                ("https://www.deezer.com/album/1262014", 3),  # Nevermind
                ("https://www.deezer.com/album/6575789", 6),  # Random Access Memories
            ),
        ),
    )
}

# Two clicks at once must not create the accounts twice. Development runs a single process.
_creating = threading.Lock()


class DevAccountService:
    """The test accounts, to sign in to with one click while developing. Created when the database lacks them."""

    @staticmethod
    def names() -> list[str]:
        return list(TEST_ACCOUNTS) if get_settings().test_mode else []

    def sign_in(self, db: Session, *, username: str, deezer: DemoDeezer) -> str:
        """Creates the missing accounts first, with their duels. Returns a token."""
        if username not in self.names():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Test account not found")
        with _creating:
            known = {name: self._find(db, account) for name, account in TEST_ACCOUNTS.items()}
            if not all(known.values()):
                users = [
                    known[name] or self._create(db, account, deezer=deezer) for name, account in TEST_ACCOUNTS.items()
                ]
                self._befriend(db, *users)
            user = self._find(db, TEST_ACCOUNTS[username])
        return token_of(user)

    @staticmethod
    def _find(db: Session, account: DevAccount) -> AppUser | None:
        return db.scalar(select(AppUser).where(AppUser.email == account.email))

    def _create(self, db: Session, account: DevAccount, *, deezer: DemoDeezer) -> AppUser:
        # Taken if the account before this one got another email address in the settings.
        taken = db.scalar(select(AppUser.user_id).where(has_username(account.username)))
        user = AppUser(
            username=new_username() if taken else account.username,
            email=account.email,
            password_hash=get_password_hash(TEST_PASSWORD),
            is_active=True,
        )
        db.add(user)
        db.commit()
        user_id = user.user_id
        try:
            for link, rounds in account.lists:
                imported = PlaylistService().import_from_deezer(
                    db, user_id=user_id, link=link, overwrite=False, deezer=deezer
                )
                self._play(db, account, user_id=user_id, playlist=imported.playlist, link=link, rounds=rounds)
        except Exception:
            # Without Deezer, no half-made account: the next click starts again.
            db.rollback()
            delete_users(db, [user_id])
            db.commit()
            raise
        return user

    @staticmethod
    def _play(db: Session, account: DevAccount, *, user_id: int, playlist: Playlist, link: str, rounds: int) -> None:
        """Plays real duels, so that everything computed from them is right. Always the same ones for a given list."""
        playlist_id = playlist.playlist_id
        track_ids = list(
            db.scalars(
                select(PlaylistTrack.track_id)
                .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
                .order_by(PlaylistTrack.position)
            )
        )
        # Half of the taste is common to everyone: the two accounts agree on some tracks only.
        taste = {
            track_id: random.Random(f"{track_id}").gauss() + random.Random(f"{account.username} {track_id}").gauss()
            for track_id in track_ids
        }
        order = random.Random(f"{account.username} {link}")
        played: list[tuple[int, int]] = []  # the duel, and how many days ago
        for days_ago in range(rounds, 0, -1):
            order.shuffle(track_ids)
            for a_id, b_id in zip(track_ids[::2], track_ids[1::2], strict=False):
                comparison = MatchupService().submit_result(
                    db,
                    user_id=user_id,
                    playlist_id=playlist_id,
                    track_a_id=a_id,
                    track_b_id=b_id,
                    result=_answer(taste[a_id] - taste[b_id]),
                )
                played.append((comparison.comparison_id, days_ago))
        if not played:
            return

        # One round a day, up to yesterday: duels of today would make the app say that the dose is done.
        now = datetime.now(UTC)
        for i, (comparison_id, days_ago) in enumerate(played):
            db.get(Comparison, comparison_id).created_at = now - timedelta(days=days_ago) + timedelta(seconds=10 * i)
        first_duel = now - timedelta(days=rounds)
        playlist.created_at = first_duel - timedelta(minutes=5)
        playlist.period_started_at = first_duel
        db.commit()

    @staticmethod
    def _befriend(db: Session, alice: AppUser, bob: AppUser) -> None:
        friends = FriendService()
        if friends.relation(db, alice.user_id, bob.user_id) == "none":
            friends.request(db, user_id=alice.user_id, username=bob.username)
            friends.accept(db, user_id=bob.user_id, other_id=alice.user_id)


def _answer(preference: float) -> str:
    if abs(preference) < 0.2:
        return "D"
    return ("A" if preference > 0 else "B") + ("+" if abs(preference) > 2 else "")
