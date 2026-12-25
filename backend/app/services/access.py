"""Who may open which ranking and which profile: every query goes through these. The rules: docs/social-rules.md."""

from collections.abc import Collection

from sqlalchemy import ColumnElement, and_, false, or_, select, union
from sqlalchemy.orm import InstrumentedAttribute

from app.models.app_user import AppUser
from app.models.invite import Invite
from app.models.invite_ask import InviteAsk
from app.models.playlist import Playlist
from app.models.playlist_member import PlaylistMember
from app.services.friend_service import blocked_with, friends_of


def accessible_to(user_id: int) -> ColumnElement[bool]:
    """The playlists someone ranks: their own, and those shared with them."""
    # One list of ids rather than two conditions: with an OR, the database reads the playlists of everyone.
    return Playlist.playlist_id.in_(
        union(
            select(Playlist.playlist_id).where(Playlist.user_id == user_id),
            select(PlaylistMember.playlist_id).where(PlaylistMember.user_id == user_id),
        )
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
            AppUser.visibility == "public",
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
    is_member = select(PlaylistMember.user_id).where(PlaylistMember.playlist_id == Playlist.playlist_id)
    return (
        select(Invite.token)
        .where(
            Invite.token == token,
            Invite.playlist_id == Playlist.playlist_id,
            Invite.user.has(AppUser.is_active),
            or_(Invite.user_id == Playlist.user_id, Invite.user_id.in_(is_member.correlate(Playlist))),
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
    return Playlist.is_counted


def shown_to_everyone() -> ColumnElement[bool]:
    """The rankings anyone with an account may see, each made by one person: what may be used without naming them."""
    return and_(drawn_without_a_name(), Playlist.user.has(AppUser.visibility == "public"))


def drawn_without_a_name() -> ColumnElement[bool]:
    """
    The rankings behind the map of tastes, where a person is a dot among all: those of closed profiles too, but not the
    hidden ones. Whoever names one of these people checks `open_to` first.
    """
    return and_(
        Playlist.is_hidden.is_(False),
        ~Playlist.members.any(),
        Playlist.user_id.in_(select(AppUser.user_id).where(AppUser.is_guest.is_(False), AppUser.is_active)),
    )


def ranked_by_friends(viewer: AppUser) -> ColumnElement[bool]:
    """
    The rankings of someone's friends they may know of: those on the profiles they may see, each made by one person,
    from the first duel. A hidden one stays out, even for someone it is shared with.
    """
    return and_(
        Playlist.user_id.in_(friends_of(viewer.user_id)),
        Playlist.user.has(open_to(viewer)),
        Playlist.is_hidden.is_(False),
        ~Playlist.members.any(),
        Playlist.nb_comparisons > 0,
    )
