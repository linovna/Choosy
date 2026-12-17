"""Keeps the tastes of everyone as vectors, and answers from them: who is close to whom, and how common a taste is.

Learning reads every ranking, so it is done once a day. Between two times, someone who plays is only placed again, in a
few milliseconds. The maths are in `taste_model` and `taste_map`, the choices in docs/ranking/vectors.md.
"""

from __future__ import annotations

import logging
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import numpy as np
from sqlalchemy import ColumnElement, Row, and_, case, delete, func, insert, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.ranking import COMPARABLE_FROM
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.taste import DIMENSIONS, TastePerson, TasteSpace, TasteTrack
from app.models.track import Track
from app.schemas.social import UserSummary
from app.schemas.taste import FriendOnMap, Landmark, TasteMapPublic, TastePlace
from app.services import taste_map, taste_model
from app.services.compatibility_service import MIN_TRACKS
from app.services.friend_service import friends_of
from app.services.playlist_service import drawn_without_a_name, open_to
from app.services.rate_limit_service import RateLimitService
from app.services.taste_model import Floats, Opinions

logger = logging.getLogger(__name__)

# Fewer, and there is nothing to learn from: everyone would look alike.
MIN_PEOPLE = 200
# A vector from less would say more about luck than about a taste.
MIN_OPINIONS = 10
# From here, where someone is on the map hardly moves any more: three albums.
SURE_FROM = 36
LEARNED_EVERY = timedelta(days=1)
# A visitor waits for it, about five seconds at most. Beyond this many people, schedule `scripts/learn_tastes.py`.
LEARNED_DURING_A_VISIT = 2000
# Whom a taste is measured against: enough for the part of them who share it to be right within a point or two.
CROWD = 1000
# Dots on the map, however many people there are.
DOTS = 6000
NEAREST_ON_MAP = 6
# As wide as the part of the map that a name stands for.
LANDMARK_REACH = 0.16
LANDMARKS = 150
# Closer than that, two artists say the same thing. The page shows those that have room, more and more when zooming in.
LANDMARK_GAP = 0.02


@dataclass(frozen=True)
class _Table:
    """What people rank, read from the database. `people` and `tracks`: the ids behind the numbers of the opinions."""

    opinions: Opinions
    people: list[int]
    tracks: list[int]


class TasteSpaceService:
    def current(self, db: Session) -> TasteSpace | None:
        """Learned again first when it is a day old, by one visitor among all."""
        space = db.scalar(select(TasteSpace).order_by(TasteSpace.space_id.desc()).limit(1))
        if space:
            # On its own: another visitor may replace it before this answer is ready.
            db.expunge(space)
        if space and datetime.now(UTC) - _utc(space.learned_at) < LEARNED_EVERY:
            return space
        if not _has_vectors(db) or not MIN_PEOPLE <= _count_people(db) <= LEARNED_DURING_A_VISIT:
            return space
        if not RateLimitService().is_due(db, key="tastes", seconds=int(LEARNED_EVERY.total_seconds())):
            return space
        return self.learn(db) or space

    def learn(self, db: Session) -> TasteSpace | None:
        """Everything again, from all the rankings. Readers keep the former space until the new one is complete."""
        table = _read(db, drawn_without_a_name())
        if len(table.people) < MIN_PEOPLE:
            return None
        learned = taste_model.learn(table.opinions, len(table.people), len(table.tracks))
        # By lot, but nearly the same lot each day: the map is drawn on the same people, and keeps its shape.
        lot = np.array([(user_id * 2654435761) % 2**32 for user_id in table.people])
        order = np.argsort(lot)
        people, ids = learned.people[order], [table.people[i] for i in order]
        crowd = people[:CROWD]
        close = taste_model.close_from(crowd)
        places = self._draw(db, ids[:CROWD], crowd)
        places = np.concatenate([places, taste_map.settle(people[CROWD:], crowd, places)])
        numbers = np.empty(len(ids), np.int64)
        numbers[order] = np.arange(len(ids))
        space = TasteSpace(
            nb_people=len(ids),
            overlap=learned.overlap.tobytes(),
            shape=learned.shape.tobytes(),
            close_from=close,
            company=np.quantile(taste_model.company(people, crowd, close), np.linspace(0, 1, 101)).tolist(),
            landmarks=_landmarks(db, table, places[numbers]),
        )
        db.execute(delete(TasteSpace))
        db.add(space)
        db.flush()
        tracks = zip(table.tracks, learned.tracks.tolist(), strict=True)
        _insert(db, TasteTrack, [{"track_id": t, "space_id": space.space_id, "taste": v} for t, v in tracks])
        rows = zip(ids, people.tolist(), places.tolist(), strict=True)
        _insert(
            db,
            TastePerson,
            [
                {"user_id": i, "space_id": space.space_id, "taste": v, "x": x, "y": y, "number": number}
                for number, (i, v, (x, y)) in enumerate(rows)
            ],
        )
        db.commit()
        db.refresh(space)
        db.expunge(space)
        logger.info("Tastes of %d people learned from %d opinions", len(ids), len(table.opinions.love))
        return space

    def find(self, db: Session, space: TasteSpace, *, viewer: AppUser) -> Floats | None:
        """The taste of the viewer, from all they ranked alone up to now. None when that is too little.

        What the others may find is written down on the way: without what the viewer hides.
        """
        rows = db.execute(
            _rankings(Playlist.user_id == viewer.user_id, ~Playlist.members.any())
            .add_columns(TasteTrack.taste, case((drawn_without_a_name(), 1), else_=0))
            # A track that nobody had ranked when the space was learned has no place in it yet.
            .join(TasteTrack, TasteTrack.track_id == PlaylistTrack.track_id)
        ).all()
        everything = _place(space, rows)
        shown = [row for row in rows if row[-1]]
        self._save(db, space, viewer, everything if len(shown) == len(rows) else _place(space, shown))
        return everything

    def closest(self, db: Session, taste: Floats, *, among: ColumnElement[bool], limit: int) -> dict[int, float]:
        """The people whose taste is the closest, and how close it is. `among`: a condition on `AppUser`."""
        # The index gives the closest people first, then `among` leaves some out: it goes on until there are enough.
        db.execute(text("SET LOCAL hnsw.iterative_scan = relaxed_order"))
        db.execute(text(f"SET LOCAL hnsw.ef_search = {2 * limit}"))
        distance = TastePerson.taste.max_inner_product(taste)
        rows = db.execute(
            select(TastePerson.user_id, distance)
            .where(TastePerson.user_id.in_(select(AppUser.user_id).where(among)))
            .order_by(distance)
            .limit(limit)
        )
        return {user_id: -minus for user_id, minus in rows}

    def map(self, db: Session, *, viewer: AppUser) -> TasteMapPublic:
        space = self.current(db)
        if not space:
            return TasteMapPublic(nb_people=_count_people(db), people_needed=MIN_PEOPLE)
        taste = self.find(db, space, viewer=viewer)
        # Those whose profile is open to us, unless they do not want to be shown to people they do not know.
        is_friend = AppUser.user_id.in_(friends_of(viewer.user_id))
        may_be_named = and_(open_to(viewer), or_(AppUser.is_suggested, is_friend))
        dots = db.execute(
            select(TastePerson.x, TastePerson.y, case((may_be_named, AppUser.username)).label("name"))
            .join(AppUser, AppUser.user_id == TastePerson.user_id)
            .where(TastePerson.number < DOTS, TastePerson.user_id != viewer.user_id)
            .order_by(TastePerson.x)  # says nothing of who is who
        ).all()
        friends = db.execute(
            select(AppUser, TastePerson.x, TastePerson.y)
            .join(TastePerson, TastePerson.user_id == AppUser.user_id)
            # The dot of a friend with a closed profile stays without a name, like that of anyone.
            .where(is_friend, AppUser.is_active, open_to(viewer))
            .order_by(AppUser.username)
        ).all()
        return TasteMapPublic(
            nb_people=space.nb_people,
            people_needed=MIN_PEOPLE,
            dots=[round(1000 * value) for dot in dots for value in (dot.x, dot.y)],
            names=[dot.name for dot in dots],
            landmarks=[Landmark(**landmark) for landmark in space.landmarks],
            friends=[
                FriendOnMap(**UserSummary.model_validate(friend).model_dump(), x=x, y=y) for friend, x, y in friends
            ],
            me=self._describe(db, space, viewer, taste) if taste is not None else None,
        )

    def _describe(self, db: Session, space: TasteSpace, viewer: AppUser, taste: Floats) -> TastePlace:
        is_close = TastePerson.taste.max_inner_product(taste) < -space.close_from
        share = db.scalar(
            select(func.avg(case((is_close, 1.0), else_=0.0))).where(
                TastePerson.number < CROWD, TastePerson.user_id != viewer.user_id
            )
        )
        x, y = _spot(db, taste, viewer)
        nb_tracks = db.scalar(
            select(func.count(PlaylistTrack.track_id.distinct()))
            .join(Playlist)
            .where(
                Playlist.user_id == viewer.user_id,
                ~Playlist.members.any(),
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        )
        rarer = np.searchsorted(space.company, float(share or 0), side="right") / len(space.company)
        return TastePlace(x=x, y=y, rarity=1 - rarer, share=float(share or 0), is_sure=nb_tracks >= SURE_FROM)

    def _save(self, db: Session, space: TasteSpace, viewer: AppUser, taste: Floats | None) -> None:
        here = TastePerson.user_id == viewer.user_id
        if taste is None:
            db.execute(delete(TastePerson).where(here))
            db.commit()
            return
        known = db.scalar(select(TastePerson).where(here))
        if known and np.allclose(known.taste, taste, atol=1e-4):
            return
        x, y = _spot(db, taste, viewer)
        # Newcomers come last, after the sample drawn by lot, until everything is learned again.
        person = known or TastePerson(user_id=viewer.user_id, number=space.nb_people + viewer.user_id)
        person.space_id, person.taste, person.x, person.y = space.space_id, taste.tolist(), x, y
        db.add(person)
        try:
            db.commit()
        except IntegrityError:
            # A new space came meanwhile, with everyone in it, or the same person asked twice at once.
            db.rollback()

    @staticmethod
    def _draw(db: Session, ids: list[int], crowd: Floats) -> Floats:
        rows = db.execute(select(TastePerson.user_id, TastePerson.x, TastePerson.y).where(TastePerson.user_id.in_(ids)))
        before = {user_id: (x, y) for user_id, x, y in rows}
        if len(before) < len(ids) / 2:
            return taste_map.draw(crowd)
        known = [i for i, user_id in enumerate(ids) if user_id in before]
        spots = np.array([before[ids[i]] for i in known], np.float32)
        start = taste_map.settle(crowd, crowd[known], spots)
        start[known] = spots
        return taste_map.draw(crowd, start)


def _rankings(*conditions: ColumnElement[bool]):
    """Each track that means something: whose, in which ranking, its rating and its doubt."""
    return (
        select(
            Playlist.user_id,
            PlaylistTrack.playlist_id,
            PlaylistTrack.track_id,
            PlaylistTrack.elo_rating,
            PlaylistTrack.doubt,
        )
        .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
        .where(PlaylistTrack.hidden.is_(None), PlaylistTrack.matches_played >= COMPARABLE_FROM, *conditions)
    )


def _loves(rows: Sequence[Row]) -> tuple[np.ndarray, np.ndarray, Floats]:
    """Which rows are in a ranking long enough, then the number of their ranking, and the love."""
    rankings = np.unique([row.playlist_id for row in rows], return_inverse=True)[1]
    kept = np.bincount(rankings)[rankings] >= MIN_TRACKS
    rankings = np.unique(rankings[kept], return_inverse=True)[1]
    ratings = np.array([row.elo_rating for row in rows])[kept]
    doubts = np.array([row.doubt for row in rows])[kept]
    return np.flatnonzero(kept), rankings, taste_model.love_in(rankings, ratings, doubts)


def _place(space: TasteSpace, rows: Sequence[Row]) -> Floats | None:
    if len(rows) < MIN_OPINIONS:
        return None
    kept, _, love = _loves(rows)
    if len(kept) < MIN_OPINIONS:
        return None
    known = np.array([rows[i].taste for i in kept], np.float32)
    square = (DIMENSIONS, DIMENSIONS)
    overlap = np.frombuffer(space.overlap, np.float32).reshape(square)
    return taste_model.place(love, known, overlap, np.frombuffer(space.shape, np.float32).reshape(square))


def _read(db: Session, *conditions: ColumnElement[bool]) -> _Table:
    rows = db.execute(_rankings(*conditions).order_by(Playlist.user_id, PlaylistTrack.playlist_id)).all()
    nobody = np.empty(0, np.int64)
    if not rows:
        return _Table(Opinions(nobody, nobody, nobody, np.empty(0, np.float32)), [], [])
    kept, rankings, love = _loves(rows)
    people = np.array([rows[i].user_id for i in kept])
    # Those with too little would be placed by luck, and would mislead the others.
    ids, numbers = np.unique(people, return_inverse=True)
    enough = np.bincount(numbers)[numbers] >= MIN_OPINIONS
    ids, numbers = np.unique(people[enough], return_inverse=True)
    tracks, track_numbers = np.unique([rows[i].track_id for i in kept[enough]], return_inverse=True)
    rankings = np.unique(rankings[enough], return_inverse=True)[1]
    return _Table(Opinions(numbers, track_numbers, rankings, love[enough]), ids.tolist(), tracks.tolist())


def _landmarks(db: Session, table: _Table, places: Floats) -> list[dict]:
    """The artists that tell the parts of the map apart: many people rank them, and those people are close together."""
    artists = dict(db.execute(select(Track.track_id, Track.artist).where(Track.track_id.in_(table.tracks))).all())
    fans: dict[str, set[int]] = {}
    for person, track in zip(table.opinions.people.tolist(), table.opinions.tracks.tolist(), strict=True):
        if artist := artists.get(table.tracks[track]):
            fans.setdefault(artist, set()).add(person)
    # An artist ranked by a few people would point at them.
    least = max(2 * get_settings().min_people_for_common_scores, len(table.people) // 200)
    marks = []
    for artist, people in Counter({a: len(p) for a, p in fans.items() if len(p) >= least}).most_common(150):
        spots = places[list(fans[artist])]
        centre = np.median(spots, 0)
        for _ in range(8):  # climbs to where they are the most numerous
            weight = np.exp(-((spots - centre) ** 2).sum(1) / (2 * (LANDMARK_REACH / 2) ** 2))
            centre = (weight[:, None] * spots).sum(0) / max(float(weight.sum()), 1e-9)
        there = float((np.linalg.norm(spots - centre, axis=1) < LANDMARK_REACH).mean())
        marks.append((there * people**0.5, artist, centre))
    chosen: list[dict] = []
    for _, artist, (x, y) in sorted(marks, key=lambda mark: (-mark[0], mark[1])):
        if all(np.hypot(x - c["x"], y - c["y"]) > LANDMARK_GAP for c in chosen):
            chosen.append({"name": artist, "x": round(float(x), 3), "y": round(float(y), 3)})
    return chosen[:LANDMARKS]


def _spot(db: Session, taste: Floats, viewer: AppUser) -> tuple[float, float]:
    """On the map, between the people they resemble most."""
    distance = TastePerson.taste.max_inner_product(taste)
    rows = db.execute(
        select(TastePerson.taste, TastePerson.x, TastePerson.y)
        .where(TastePerson.user_id != viewer.user_id)
        .order_by(distance)
        .limit(NEAREST_ON_MAP)
    ).all()
    near = np.array([row.taste for row in rows], np.float32)
    spots = np.array([(row.x, row.y) for row in rows], np.float32)
    x, y = taste_map.settle(taste[None], near, spots, nearest=NEAREST_ON_MAP)[0].tolist()
    return x, y


def _count_people(db: Session) -> int:
    """Those who have ranked something, whatever their profile shows."""
    return db.scalar(
        select(func.count(Playlist.user_id.distinct())).where(Playlist.nb_comparisons > 0, drawn_without_a_name())
    )


def _insert(db: Session, model: type, rows: list[dict]) -> None:
    for start in range(0, len(rows), 1000):
        db.execute(insert(model), rows[start : start + 1000])


def _has_vectors(db: Session) -> bool:
    """SQLite, where most tests run, cannot compare vectors."""
    return db.get_bind().dialect.name == "postgresql"


def _utc(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)
