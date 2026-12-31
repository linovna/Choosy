"""How the ratings of a playlist moved, duel after duel.

Read from what each duel recorded, not computed again: the ratings before a duel are those the ranking showed at that
moment, full refits included. One statement, whatever the number of tracks and duels.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from itertools import groupby
from operator import attrgetter
from typing import NamedTuple

from sqlalchemy import func, or_, select, union_all
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.playlist_track import PlaylistTrack
from app.services.playlist_service import PlaylistService

# Enough for the whole width of a screen.
MOST_MOMENTS = 150
# With thousands of songs, as many moments would make an answer of several megabytes, to draw lines that nobody could
# tell apart: so many points in all, and never fewer moments than the chart of friends has.
MOST_POINTS = 120_000
FEWEST_MOMENTS = 60


def moments_for(nb_tracks: int) -> int:
    return max(min(MOST_MOMENTS, FEWEST_MOMENTS), min(MOST_MOMENTS, MOST_POINTS // max(1, nb_tracks)))


class Stay(NamedTuple):
    """What the duels of a track between two moments did to it. ``moment``: the one that ends them, from 1."""

    moment: int
    before: float
    after: float


@dataclass(frozen=True)
class History:
    """The ratings at a few moments, from before any duel to now."""

    duels: list[int]  # played so far
    dates: list[datetime]  # of the last of them; of the first duel, for the first moment
    ratings: dict[int, list[int]]


class HistoryService:
    def get_history(self, db: Session, *, user: AppUser, playlist_id: int) -> History:
        """For whoever may see the ranking."""
        playlist, _ = PlaylistService().get_visible_playlist(db, user=user, playlist_id=playlist_id)
        most = moments_for(playlist.nb_tracks)
        numbered = (
            select(
                Comparison,
                func.row_number().over(order_by=Comparison.comparison_id).label("duel"),
                func.count().over().label("total"),
            )
            .where(Comparison.playlist_id == playlist_id, Comparison.result != "S")
            .cte("numbered")
        )
        duel = numbered.c
        step = (duel.total + most - 1) // most
        sides = union_all(
            *(
                select(
                    track.label("track_id"),
                    before.label("before"),
                    after.label("after"),
                    duel.duel,
                    duel.total,
                    duel.created_at,
                    step.label("step"),
                    ((duel.duel + step - 1) // step).label("moment"),
                )
                for track, before, after in (
                    (duel.track_a_id, duel.rating_a_before, duel.rating_a_after),
                    (duel.track_b_id, duel.rating_b_before, duel.rating_b_after),
                )
            )
        ).cte("sides")
        side = sides.c
        stay = {"partition_by": (side.track_id, side.moment)}
        ranked = select(
            sides,
            func.row_number().over(**stay, order_by=side.duel).label("from_first"),
            func.row_number().over(**stay, order_by=side.duel.desc()).label("from_last"),
        ).subquery()
        row = ranked.c
        rows = db.execute(
            select(ranked, PlaylistTrack.elo_rating, PlaylistTrack.hidden)
            .join(PlaylistTrack, PlaylistTrack.track_id == row.track_id)
            .where(PlaylistTrack.playlist_id == playlist_id, or_(row.from_first == 1, row.from_last == 1))
            .order_by(row.track_id, row.duel)
        ).all()
        if not rows:
            return History([], [], {})

        total, step = rows[0].total, rows[0].step
        duels = [*range(0, total, step), total]
        # Hidden tracks are read too, for the dates: the last duel before a moment may be theirs.
        dates = [min(r.created_at for r in rows)] * len(duels)
        for r in rows:
            dates[r.moment] = max(dates[r.moment], r.created_at)
        ratings = {}
        for track_id, played in groupby((r for r in rows if r.hidden is None), attrgetter("track_id")):
            played = list(played)
            stays = []
            for moment, inside in groupby(played, attrgetter("moment")):
                first, *others = inside
                stays.append(Stay(moment, first.before, (others or [first])[-1].after))
            ratings[track_id] = curve(stays, now=played[0].elo_rating, moments=len(duels))
        return History(duels, dates, ratings)


def curve(stays: Iterable[Stay], *, now: float, moments: int) -> list[int]:
    """The rating of a track at each moment. Until its first duel, it keeps the one it started with.

    Between its duels, a track also moves a little when the ratings are refitted. Only where it ends up is known: the
    way there is drawn as a straight line. The last moment is the rating of the ranking.
    """
    values: list[float] = []
    for moment, before, after in [*stays, Stay(moments, now, now)]:
        start, idle = values[-1] if values else before, moment - len(values)
        values += [start + (before - start) * i / idle for i in range(1, idle + 1)]
        values.append(after)
    return [round(value) for value in [*values[: moments - 1], now]]
