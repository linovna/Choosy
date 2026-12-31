"""Who may open which ranking and which profile: every query goes through these. The rules: docs/social-rules.md."""

from collections.abc import Collection
from datetime import UTC, datetime

from sqlalchemy import ColumnElement, and_, false, or_, select
from sqlalchemy.orm import InstrumentedAttribute, aliased

from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.group import Group, GroupInvite, GroupMember
from app.models.invite import Invite
from app.models.invite_ask import InviteAsk
from app.models.playlist import Playlist
from app.services.friend_service import blocked_with, friends_of


def accessible_to(user_id: int) -> ColumnElement[bool]:
    """The playlists someone ranks: their own, and no others."""
    return Playlist.user_id == user_id


def played_by(user_id: int) -> ColumnElement[bool]:
    """The duels someone played: those of their rankings, where nobody else plays."""
    return Comparison.playlist_id.in_(select(Playlist.playlist_id).where(accessible_to(user_id)))


def open_to_everyone() -> ColumnElement[bool]:
    """The people whose profile anyone may see, for good or for now. Guests are outside of it."""
    return and_(
        AppUser.is_guest.is_(False), or_(AppUser.visibility == "public", AppUser.open_until > datetime.now(UTC))
    )


def open_to(viewer: AppUser) -> ColumnElement[bool]:
    """The people whose profile someone may see. The only rule of visibility; guests are outside of it."""
    if viewer.is_guest:
        return false()
    return and_(
        AppUser.is_guest.is_(False),
        AppUser.user_id.not_in(blocked_with(viewer.user_id)),
        or_(
            AppUser.user_id == viewer.user_id,
            open_to_everyone(),
            and_(AppUser.visibility == "friends", AppUser.user_id.in_(friends_of(viewer.user_id))),
        ),
    )


def visible_to(viewer: AppUser) -> ColumnElement[bool]:
    """The playlists someone may look at: those they rank, and those on the profiles they may see."""
    return or_(
        accessible_to(viewer.user_id),
        and_(Playlist.is_hidden.is_(False), Playlist.user.has(open_to(viewer))),
    )


def opened_by_link(token: str | InstrumentedAttribute[str]) -> ColumnElement[bool]:
    """
    The playlist of this link, as long as its sender ranks it: having the link is enough to compare with the sender,
    whatever the profiles show. Nothing else opens: neither its page nor its duels. ``token``: also the column of
    `InviteAsk`, for the asks that still lead somewhere.
    """
    return (
        select(Invite.token)
        .where(
            Invite.token == token,
            Invite.playlist_id == Playlist.playlist_id,
            Invite.user.has(AppUser.is_active),
            Invite.user_id == Playlist.user_id,
        )
        .correlate(Playlist, InviteAsk)
        .exists()
    )


def compared_by_link(source: Playlist, user_ids: Collection[int]) -> ColumnElement[bool]:
    """
    The rankings that people have of the music of a link. Only for those who answered it, or who look at their own:
    answering is agreeing to compare with the sender and the others, whatever the profiles show.
    """
    column = Playlist.album_id if source.album_id is not None else Playlist.deezer_playlist_id
    return and_(Playlist.user_id.in_(user_ids), column == source.deezer_id)


def counted_for_everyone() -> ColumnElement[bool]:
    """
    The rankings of albums that make the common ratings, the same whoever looks. Kept on each ranking, for a page to
    find them without reading those of everyone: the rule is `figures_service.should_count`.
    """
    return and_(Playlist.is_counted, Playlist.album_id.is_not(None))


def shown_to_everyone() -> ColumnElement[bool]:
    """
    The rankings anyone with an account may see: what may be used without naming the people behind them. Not those of a
    profile open for a while only: what is counted is stored, and nothing would take them out in time.
    """
    return and_(drawn_without_a_name(), Playlist.user.has(AppUser.visibility == "public"))


def drawn_without_a_name() -> ColumnElement[bool]:
    """
    The rankings behind the map of tastes, where a person is a dot among all: those of closed profiles too, but not the
    hidden ones. Whoever names one of these people checks `open_to` first.
    """
    return and_(
        Playlist.is_hidden.is_(False),
        Playlist.user_id.in_(select(AppUser.user_id).where(AppUser.is_guest.is_(False), AppUser.is_active)),
    )


def ranked_by_friends(viewer: AppUser) -> ColumnElement[bool]:
    """
    The rankings of someone's friends they may know of: those on the profiles they may see, from the first duel.
    A hidden one stays out.
    """
    return and_(
        # From the friends: `Playlist.user.has` would have the database go through all the accounts.
        Playlist.user_id.in_(
            select(AppUser.user_id).where(AppUser.user_id.in_(friends_of(viewer.user_id)), open_to(viewer))
        ),
        Playlist.is_hidden.is_(False),
        Playlist.nb_comparisons > 0,
    )


def member_of(user_id: int) -> ColumnElement[bool]:
    """The groups someone is in."""
    return Group.group_id.in_(
        select(GroupMember.group_id).where(GroupMember.user_id == user_id, GroupMember.removed_at.is_(None))
    )


def invited_to_group(user_id: int) -> ColumnElement[bool]:
    """
    `GroupInvite`, for those that wait for the answer of this person: from a friend who is still a member.
    """
    sender = aliased(GroupMember)
    return and_(
        GroupInvite.user_id == user_id,
        GroupInvite.taken_back_at.is_(None),
        GroupInvite.put_away_at.is_(None),
        GroupInvite.group_id.not_in(
            select(GroupMember.group_id).where(GroupMember.user_id == user_id, GroupMember.removed_at.is_(None))
        ),
        GroupInvite.invited_by_id.in_(friends_of(user_id)),
        select(sender.user_id)
        .join(AppUser, AppUser.user_id == sender.user_id)
        .where(
            sender.group_id == GroupInvite.group_id,
            sender.user_id == GroupInvite.invited_by_id,
            sender.removed_at.is_(None),
            AppUser.is_active,
        )
        .correlate(GroupInvite)
        .exists(),
    )


def group_listed_to(viewer: AppUser) -> ColumnElement[bool]:
    """The groups someone may come across: the open ones, and theirs. Having the link of another one opens it too."""
    return or_(Group.is_open, member_of(viewer.user_id))


def played_in_groups_of(viewer: AppUser) -> ColumnElement[bool]:
    """The rankings behind those of the groups someone is in or may come across, to listen to their songs."""
    listed = select(Group.group_id).where(group_listed_to(viewer))
    return and_(
        Playlist.is_hidden.is_(False),
        Playlist.user_id.in_(
            select(GroupMember.user_id).where(GroupMember.group_id.in_(listed), GroupMember.removed_at.is_(None))
        ),
    )


def counted_in_group(group_id: int) -> ColumnElement[bool]:
    """
    The rankings that a group puts together, the same whoever looks. Joining is agreeing to it, whatever the profile
    shows; a hidden ranking still stays out.
    """
    return and_(
        Playlist.is_hidden.is_(False),
        Playlist.user_id.in_(
            select(GroupMember.user_id)
            .join(AppUser, AppUser.user_id == GroupMember.user_id)
            .where(GroupMember.group_id == group_id, GroupMember.removed_at.is_(None), AppUser.is_active)
        ),
    )
