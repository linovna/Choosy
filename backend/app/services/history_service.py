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

from app.models.comparison import Comparison
from app.models.playlist_track import PlaylistTrack
from app.services.playlist_service import PlaylistService

# Enough for the whole width of a screen.
MOST_MOMENTS = 150


class Stay(NamedTuple):
    """What the duels of a track between two moments did to it. ``moment``: the one that ends them, from 1."""

    moment: int
    before: float
    after: float
    several: bool = False  # more than one duel


@dataclass(frozen=True)
class History:
    """The ratings at a few moments, the last one being now."""

    duels: list[int]  # played so far
    dates: list[datetime]  # of the last of them
    ratings: dict[int, list[int | None]]


class HistoryService:
    def get_history(self, db: Session, *, user_id: int, playlist_id: int) -> History:
        """For those who rank the playlist: its duels are not shown to a visitor."""
        PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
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
        step = (duel.total + MOST_MOMENTS - 1) // MOST_MOMENTS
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
                stays.append(Stay(moment, first.before, (others or [first])[-1].after, several=bool(others)))
            ratings[track_id] = curve(stays, now=played[0].elo_rating, moments=len(duels))
        # Until a track has started, there is nothing to draw.
        first = min((next(i for i, v in enumerate(c) if v is not None) for c in ratings.values()), default=0)
        return History(duels[first:], dates[first:], {track_id: c[first:] for track_id, c in ratings.items()})


def curve(stays: Iterable[Stay], *, now: float, moments: int) -> list[int | None]:
    """The rating of a track at each moment, None until its second duel.

    Every track starts with the same rating, and its first duel moves it far at once: that jump would hide the rest.
    A track with a single duel starts there.

    Between its duels, a track also moves a little when the ratings are refitted. Only where it ends up is known: the
    way there is drawn as a straight line. The last moment is the rating of the ranking.
    """
    values: list[float | None] = [None] * moments
    stays = list(stays)
    last = None
    for moment, before, after, _ in [*stays, Stay(moments, now, now)]:
        if last is not None:
            start, idle = values[last], moment - 1 - last
            for i in range(1, idle + 1):
                values[last + i] = start + (before - start) * i / idle
        if moment < moments:
            values[moment] = after
            last = moment
    values[-1] = now
    start = stays[0 if stays[0].several or len(stays) == 1 else 1].moment
    return [None if value is None or moment < start else round(value) for moment, value in enumerate(values)]
