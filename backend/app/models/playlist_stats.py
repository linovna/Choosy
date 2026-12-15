"""Figures of a playlist, computed in SQL and loaded with each playlist."""

from sqlalchemy import Float, case, cast, func, select
from sqlalchemy.orm import column_property

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_member import PlaylistMember
from app.models.playlist_track import PlaylistTrack

Playlist.nb_comparisons = column_property(
    select(func.count(Comparison.comparison_id))
    .where(Comparison.playlist_id == Playlist.playlist_id)
    .correlate_except(Comparison)
    .scalar_subquery()
)
Playlist.nb_members = column_property(
    select(func.count(PlaylistMember.user_id))
    .where(PlaylistMember.playlist_id == Playlist.playlist_id)
    .correlate_except(PlaylistMember)
    .scalar_subquery()
)
# Matchmaking brings all tracks forward together, so the count of settled tracks stays at zero for a long
# time on a big playlist. The share of placement matches played moves with every duel.
Playlist.placement_progress = column_property(
    select(
        func.coalesce(
            func.avg(
                cast(
                    case(
                        (PlaylistTrack.matches_played >= PLACEMENT_MATCH_THRESHOLD, PLACEMENT_MATCH_THRESHOLD),
                        else_=PlaylistTrack.matches_played,
                    ),
                    Float,
                )
            )
            / PLACEMENT_MATCH_THRESHOLD,
            0.0,
        )
    )
    .where(PlaylistTrack.playlist_id == Playlist.playlist_id, PlaylistTrack.hidden.is_(None))
    .correlate_except(PlaylistTrack)
    .scalar_subquery()
)
