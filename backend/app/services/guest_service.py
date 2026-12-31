"""What becomes of a guest who signs in to an account they already had: all they did goes to it, and they disappear."""

from __future__ import annotations

import logging

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_access_token, is_current
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.feedback import Feedback
from app.models.final_comparison import FinalComparison
from app.models.group import GroupMember
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.user_skin import UserSkin
from app.services import daily_service, figures_service
from app.services.friend_service import FriendService, blocked_with
from app.services.matchup_service import MatchupService
from app.services.put_away_service import PutAwayService
from app.services.user_service import delete_users

logger = logging.getLogger(__name__)

UNSYNCED = {"synchronize_session": False}


def guest_of(db: Session, token: str | None) -> int | None:
    """The guest whose session this is. None for an account, a session that ended, or anything else."""
    try:
        payload = decode_access_token(token or "")
        guest = db.get(AppUser, int(payload["sub"]))
    except (KeyError, ValueError):
        return None
    is_theirs = guest and guest.is_guest and guest.is_active and is_current(payload, guest.password_hash)
    return guest.user_id if is_theirs else None


class GuestService:
    def bring(self, db: Session, *, token: str | None, user_id: int) -> bool | None:
        """
        Gives to this account, which was just opened, all that the guest of this session did. Only once, since the
        guest is deleted. None without a guest. Never raises: at worst nothing moves, which gives False, and one is
        signed in.
        """
        try:
            guest_id = guest_of(db, token)
            if guest_id is None:
                return None
            links = self._give(db, guest_id=guest_id, user_id=user_id)
            db.commit()
        except Exception:
            db.rollback()
            logger.exception("What a guest did could not go to their account")
            return False
        try:
            FriendService().befriend_by_links(db, user_id=user_id, tokens=links)
        except Exception:
            # The page of the result still offers it.
            db.rollback()
            logger.exception("A guest could not become the friend of who invited them")
        return True

    def _give(self, db: Session, *, guest_id: int, user_id: int) -> list[str]:
        """Gives the links that they answered as a guest."""
        figures_service.lock_rankings_of(db, guest_id, user_id)
        people = db.scalars(
            select(AppUser)
            .where(AppUser.user_id.in_((guest_id, user_id)))
            .order_by(AppUser.user_id)
            .with_for_update(of=AppUser)
            .execution_options(populate_existing=True)
        )
        by_id = {person.user_id: person for person in people}
        guest, user = by_id.get(guest_id), by_id[user_id]
        # Sent twice, or made an account meanwhile: there is nothing left to give.
        if not guest or not guest.is_guest:
            return []
        self._give_rankings(db, guest, user)

        # Two finals do not add up: each has its own finalists, and its favourites are on the profile.
        if db.scalar(select(FinalComparison.comparison_id).where(FinalComparison.user_id == user_id).limit(1)) is None:
            final = FinalComparison.user_id == guest_id
            db.execute(
                update(FinalComparison).where(final).values(user_id=user_id),
                execution_options=UNSYNCED,
            )
        owned = select(UserSkin.skin).where(UserSkin.user_id == user_id)
        db.execute(
            update(UserSkin).where(UserSkin.user_id == guest_id, UserSkin.skin.not_in(owned)).values(user_id=user_id),
            execution_options=UNSYNCED,
        )
        user.record_skin = user.record_skin or guest.record_skin
        user.eyes_skin = user.eyes_skin or guest.eyes_skin
        user.deezer_profile_id = user.deezer_profile_id or guest.deezer_profile_id
        links = self._give_answers(db, guest_id=guest_id, user_id=user_id)
        daily_service.give(db, guest_id=guest_id, user_id=user_id)
        PutAwayService().give(db, guest_id=guest_id, user_id=user_id)
        db.execute(
            update(Feedback).where(Feedback.user_id == guest_id).values(user_id=user_id), execution_options=UNSYNCED
        )
        # Someone the owner removed does not come back this way.
        in_already = select(GroupMember.group_id).where(GroupMember.user_id == user_id)
        db.execute(
            update(GroupMember)
            .where(GroupMember.user_id == guest_id, GroupMember.group_id.not_in(in_already))
            .values(user_id=user_id),
            execution_options=UNSYNCED,
        )

        db.flush()
        db.expire_all()
        # Their days stay in the totals as those of the guest they were: nothing of them is counted twice.
        delete_users(db, [guest_id])
        return links

    @staticmethod
    def _give_rankings(db: Session, guest: AppUser, user: AppUser) -> None:
        """Those of music the account does not rank move as they are. For the others, the duels join its own."""

        def of(person: AppUser) -> dict[tuple[str, int], Playlist]:
            rows = db.scalars(select(Playlist).where(Playlist.user_id == person.user_id).order_by(Playlist.playlist_id))
            return {(p.kind, p.deezer_id): p for p in rows}

        guest_id, user_id = guest.user_id, user.user_id
        known, moved = of(user), []
        for music, ranking in of(guest).items():
            if same := known.get(music):
                _fill(db, same, source=ranking)
                duels = select(Comparison).where(Comparison.playlist_id == ranking.playlist_id)
                MatchupService().add_duels(
                    db,
                    user_id=user_id,
                    playlist_id=same.playlist_id,
                    duels=db.scalars(duels.order_by(Comparison.comparison_id)).all(),
                )
            elif ranking.nb_comparisons or not _was_given(guest, ranking):
                moved.append(ranking.playlist_id)
        db.flush()
        theirs = Playlist.user_id == guest_id, Playlist.playlist_id.in_(moved)
        db.execute(update(Playlist).where(*theirs).values(user_id=user_id), execution_options=UNSYNCED)
        # Guests do not count for everyone; an account may.
        figures_service.recount(db, Playlist.playlist_id.in_(moved))

    @staticmethod
    def _give_answers(db: Session, *, guest_id: int, user_id: int) -> list[str]:
        """To the links of others: not to one's own, nor to one already answered, nor to someone blocked since."""
        answered = select(InviteAnswer.token).where(InviteAnswer.user_id == user_id)
        closed = select(Invite.token).where(or_(Invite.user_id == user_id, Invite.user_id.in_(blocked_with(user_id))))
        given = db.scalars(
            select(InviteAnswer.token).where(
                InviteAnswer.user_id == guest_id, InviteAnswer.token.not_in(answered), InviteAnswer.token.not_in(closed)
            )
        ).all()
        db.execute(
            update(InviteAnswer)
            .where(InviteAnswer.user_id == guest_id, InviteAnswer.token.in_(given))
            # The account has its own name. With one here, it would also count among those that the links brought.
            .values(user_id=user_id, name=None),
            execution_options=UNSYNCED,
        )
        return list(given)


def _was_given(guest: AppUser, ranking: Playlist) -> bool:
    """On the site, a guest starts with music they did not choose. In the app, they chose all of it."""
    settings = get_settings()
    given = settings.demo_album_ids if ranking.kind == "album" else settings.demo_playlist_ids
    return guest.last_login_at is None and ranking.deezer_id in given


def _fill(db: Session, ranking: Playlist, *, source: Playlist) -> None:
    """Gives its tracks to a ranking that was never opened: see `PlaylistService.without_tracks`."""
    tracks = PlaylistTrack.playlist_id == ranking.playlist_id
    if db.scalar(select(PlaylistTrack.track_id).where(tracks).limit(1)) is not None:
        return
    rows = db.execute(
        select(PlaylistTrack.track_id, PlaylistTrack.position, PlaylistTrack.hidden).where(
            PlaylistTrack.playlist_id == source.playlist_id
        )
    ).all()
    if rows:
        db.add_all(PlaylistTrack(playlist_id=ranking.playlist_id, **row._mapping) for row in rows)
        ranking.nb_tracks, ranking.duration_sec = source.nb_tracks, source.duration_sec
        db.flush()
