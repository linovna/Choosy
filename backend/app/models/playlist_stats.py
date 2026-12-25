"""What is computed with each playlist loaded, because it takes a glance at an index. What takes more is saved on it."""

from sqlalchemy import func, select
from sqlalchemy.orm import column_property

from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_member import PlaylistMember

Playlist.nb_members = column_property(
    select(func.count(PlaylistMember.user_id))
    .where(PlaylistMember.playlist_id == Playlist.playlist_id)
    .correlate_except(PlaylistMember)
    .scalar_subquery()
)
# Of anyone who ranks it. Read at the end of an index, not in the whole history.
Playlist.last_duel_at = column_property(
    select(func.max(Comparison.created_at))
    .where(Comparison.playlist_id == Playlist.playlist_id)
    .correlate_except(Comparison)
    .scalar_subquery()
)
