from __future__ import annotations

import random
from collections import Counter
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass
from datetime import date
from functools import cached_property
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, Row, Subquery, func, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import (
    COMPARABLE_FROM,
    FAVOURITES,
    FINAL_DUELS,
    MIN_FINALISTS,
    MIN_TRACKS_TO_STAND_OUT,
    PODIUM_FROM,
    RANKINGS_FOR_A_FINAL,
    SKIP_REST,
)
from app.models.final_comparison import FinalComparison
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.track import Track
from app.services import activity_service, daily_service
from app.services.deezer_service import DeezerService
from app.services.matchmaking_service import DuelSession, MatchmakingCandidate, MatchmakingService, PairKey, to_rest
from app.services.matchup_service import ANSWERS, SKIPPED
from app.services.move_service import Move, Standing, find_move
from app.services.playlist_service import precision_of
from app.services.preview_service import PreviewService, is_playable
from app.services.rating_service import Ranking, Tally, TrackRating, keep_direction, refit
from app.services.standout_service import Contender, choose_finalists, guess_favourites, standout_chance

# The ratings are computed from nothing each time: it takes longer to settle than after one more answer.
SWEEPS = 30
# How many meetings two tracks of one ranking start with: their duels there already say which one is better.
ALREADY_RANKED = 3


@dataclass(frozen=True)
class Duel:
    track_a_id: int
    track_b_id: int
    result: str
    is_last: bool = False

    @property
    def pair(self) -> tuple[int, int]:
        return self.track_a_id, self.track_b_id


def placed_among(*rankings: ColumnElement[bool]) -> Subquery:
    """The tracks of the ``rankings`` far enough to have a podium: the place of each, and what `chance_of` needs."""
    of_ranking = {"partition_by": PlaylistTrack.playlist_id}
    rating, doubt = PlaylistTrack.elo_rating, PlaylistTrack.doubt
    return (
        select(
            PlaylistTrack.playlist_id,
            PlaylistTrack.track_id,
            PlaylistTrack.matches_played,
            rating.label("rating"),
            doubt.label("doubt"),
            func.row_number().over(**of_ranking, order_by=RANKING_ORDER).label("place"),
            func.count().over(**of_ranking).label("size"),
            func.sum(rating).over(**of_ranking).label("total"),
            func.sum(rating * rating).over(**of_ranking).label("total_squares"),
            func.sum(doubt * doubt).over(**of_ranking).label("total_doubt2"),
        )
        .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
        .where(*rankings, Playlist.placement_progress >= PODIUM_FROM, PlaylistTrack.hidden.is_(None))
        .subquery()
    )


def chance_of(row: Row[Any]) -> float:
    """How much a row of `placed_among` stands out: `standout_chance`."""
    return standout_chance(
        row.rating,
        row.doubt,
        size=row.size,
        total=row.total,
        total_squares=row.total_squares,
        total_doubt2=row.total_doubt2,
    )


class Final:
    """Where a final stands, from its duels and from the rankings. Without database access."""

    def __init__(self, contenders: Sequence[Contender], duels: Sequence[Duel]) -> None:
        self.contenders, self.duels = contenders, duels
        self.is_decided = any(d.is_last for d in duels)
        # A skipped duel counts as played, or a track that is always skipped would hold the end back.
        self.played = Counter(track_id for d in duels for track_id in d.pair)
        answered = {track_id for d in duels if d.result != SKIPPED for track_id in d.pair}
        known = answered & {c.track_id for c in contenders}
        self.ratings = {c.track_id: TrackRating() for c in contenders}
        refit(
            # Without those that have not played: another ranking would move the favourites without a duel.
            Ranking({t: self.ratings[t] for t in self.ratings if t in known}),
            [Tally(0, *d.pair, ANSWERS[d.result]) for d in duels if d.result != SKIPPED],
            sweeps=SWEEPS,
        )
        # The first five hold their place: only a duel takes it from them.
        placed = self._by_rating(t for t in known if self.is_settled(t)) if self.is_decided else []
        self.finalists = {c.track_id: c for c in choose_finalists(contenders, seated=placed[:FAVOURITES], known=known)}
        self.placed = [track_id for track_id in placed if track_id in self.finalists]

    @property
    def is_open(self) -> bool:
        return len(self.finalists) >= MIN_FINALISTS

    @property
    def is_over(self) -> bool:
        return all(self.is_settled(t) for t in self.finalists)

    @property
    def progress(self) -> float:
        if not self.finalists:
            return 0.0
        return sum(min(self.played[t], FINAL_DUELS) for t in self.finalists) / (FINAL_DUELS * len(self.finalists))

    def is_settled(self, track_id: int) -> bool:
        return self.played[track_id] >= FINAL_DUELS

    def order(self) -> list[int]:
        """The finalists, best first. Those that have not played yet come last, as they stand out."""
        playing = self._by_rating(t for t in self.finalists if self.played[t])
        return playing + [t for t in self.finalists if not self.played[t]]

    def standing(self) -> Standing:
        return [(t, self.ratings[t].rating) for t in self.order()]

    @cached_property
    def favourites(self) -> list[int]:
        """The first five of the final. Without one played to its end, or with too few of them left, a guess."""
        chosen = self.placed[:FAVOURITES]
        songs = {self.finalists[t].song for t in chosen}
        rest = guess_favourites(c for c in self.contenders if c.song not in songs)
        return (chosen + rest)[:FAVOURITES]

    def _by_rating(self, track_ids: Iterable[int]) -> list[int]:
        return sorted(track_ids, key=lambda t: (-self.ratings[t].rating, t))

    def choose_duel(self, rng: random.Random | None = None, waiting: Sequence[PairKey] = ()) -> tuple[int, int]:
        """``waiting``: duels on the device, not answered yet, oldest first. They count as played."""
        waiting = [pair for pair in waiting if self.finalists.keys() >= {*pair}]
        latest = [*(d.pair for d in self.duels[-2 * len(self.finalists) :]), *waiting]
        played = self.played + Counter(track_id for pair in waiting for track_id in pair)
        meetings = Counter(frozenset(d.pair) for d in self.duels)

        def meetings_of(track_id: int) -> dict[int, int]:
            ranking = self.finalists[track_id].playlist_id
            return {
                other: meetings[frozenset((track_id, other))] + ALREADY_RANKED * (c.playlist_id == ranking)
                for other, c in self.finalists.items()
            }

        pair = MatchmakingService.select_matchup(
            [MatchmakingCandidate(t, self.ratings[t].rating, played[t]) for t in self.finalists],
            meetings_of,
            rng,
            session=DuelSession(latest, {t: played[t] for t in self.finalists}),
            resting=to_rest(
                (t for d in self.duels[-SKIP_REST:] if d.result == SKIPPED for t in d.pair),
                waiting,
                len(self.finalists),
            ),
        )
        assert pair, "an open final has enough tracks"
        # The side is drawn: the choice above always gives the track that is due first.
        first, second = (rng or random).sample([c.track_id for c in pair], 2)
        return first, second


@dataclass(frozen=True)
class FinalDuel:
    track_a: Track
    track_b: Track
    final: Final


@dataclass(frozen=True)
class SavedAnswer:
    comparison_id: int
    before: tuple[float, float]
    after: tuple[float, float]
    final: Final
    # None when its previews have to be renewed first: the result is not on screen yet, and must not wait for that.
    next_duel: FinalDuel | None
    # In the order of the finalists. None for a skipped duel.
    move: Move | None
    # Its tracks and those of the next duel, by id.
    moved_tracks: dict[int, Track]


# Two ways of measuring a lead may disagree on which comes first, seldom beyond the first few.
MAX_CLEAREST = 3


@dataclass(frozen=True)
class ClearestFavourite:
    track: Track
    playlist: Playlist
    # Of all the tracks of the ranking, best first.
    ratings: list[float]


class FinalService:
    """The final of someone: the tracks that stand out most in all their rankings meet, and the first five are shown
    on the profile. The rules are in docs/ranking-rules.md."""

    def load(self, db: Session, *, user_id: int) -> Final:
        rows = db.execute(
            select(
                FinalComparison.track_a_id,
                FinalComparison.track_b_id,
                FinalComparison.result,
                FinalComparison.is_last,
            )
            .where(FinalComparison.user_id == user_id)
            .order_by(FinalComparison.comparison_id)
        )
        duels = [Duel(*row) for row in rows]
        return Final(self._contenders(db, user_id=user_id, known={t for d in duels for t in d.pair}), duels)

    @staticmethod
    def _contenders(db: Session, *, user_id: int, known: Collection[int]) -> list[Contender]:
        """The first tracks of each ranking, enough to fill a profile, and those ``known`` from the final.

        Only the rankings that the profile shows: the favourites are shown to everyone who sees it. Nor those archived.
        """
        ranked = placed_among(
            Playlist.user_id == user_id, Playlist.is_hidden.is_(False), Playlist.is_archived.is_(False)
        )
        rows = db.execute(
            select(ranked, Track.title, Track.artist)
            .join(Track, Track.track_id == ranked.c.track_id)
            .where(
                ranked.c.size >= MIN_TRACKS_TO_STAND_OUT,
                ranked.c.matches_played >= COMPARABLE_FROM,
                or_(ranked.c.place <= FAVOURITES, ranked.c.track_id.in_(known)),
            )
        )
        return [
            Contender(
                row.track_id,
                row.playlist_id,
                (row.title.casefold(), row.artist.casefold()),
                chance_of(row),
            )
            for row in rows
        ]

    def clearest_favourite(self, db: Session, *, user_id: int) -> ClearestFavourite | None:
        """Of all the first tracks, the one that stands out most, if any of them does."""
        firsts: dict[int, Contender] = {}
        for c in sorted(self._contenders(db, user_id=user_id, known=()), key=lambda c: (c.chance, c.track_id)):
            firsts.setdefault(c.playlist_id, c)
        for c in list(firsts.values())[:MAX_CLEAREST]:
            rows = db.scalars(
                select(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == c.playlist_id, PlaylistTrack.hidden.is_(None))
                .order_by(*RANKING_ORDER)
            ).all()
            # What its page says too.
            _, one_in = precision_of(rows)
            if one_in and rows[0].track_id == c.track_id:
                ratings = [row.elo_rating for row in rows]
                return ClearestFavourite(db.get(Track, c.track_id), db.get(Playlist, c.playlist_id), ratings)
        return None

    @staticmethod
    def rankings_needed(final: Final) -> int:
        if final.is_open:
            return 0
        return max(1, RANKINGS_FOR_A_FINAL - len({c.playlist_id for c in final.contenders}))

    def get_next_duel(
        self, db: Session, *, user_id: int, deezer: DeezerService, waiting: Sequence[PairKey] = ()
    ) -> FinalDuel:
        """With previews that play now: it may wait for Deezer."""
        duel, _ = self._next_duel(db, self._open_final(db, user_id), waiting)
        for track in (duel.track_a, duel.track_b):
            source = db.get(Playlist, duel.final.finalists[track.track_id].playlist_id)
            PreviewService().ensure_playable(db, source=(source.kind, source.deezer_id), tracks=(track,), deezer=deezer)
        return duel

    @staticmethod
    def _next_duel(
        db: Session, final: Final, waiting: Sequence[PairKey] = (), *, also: Collection[int] = ()
    ) -> tuple[FinalDuel, dict[int, Track]]:
        """With its tracks, and those asked for in ``also``: one trip for all of them."""
        a_id, b_id = final.choose_duel(waiting=waiting)
        tracks = {t.track_id: t for t in db.scalars(select(Track).where(Track.track_id.in_({a_id, b_id, *also})))}
        return FinalDuel(tracks[a_id], tracks[b_id], final), tracks

    def _open_final(self, db: Session, user_id: int) -> Final:
        final = self.load(db, user_id=user_id)
        if not final.is_open:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Rank more albums to open your final")
        return final

    def submit_result(
        self,
        db: Session,
        *,
        user_id: int,
        track_a_id: int,
        track_b_id: int,
        result: str,
        replaces: int | None = None,
        key: str | None = None,
        day: date | None = None,
        waiting: Sequence[PairKey] = (),
    ) -> SavedAnswer:
        """``replaces``: the last duel of this person, which this answer takes the place of, or nothing changes.
        ``day``: when it was given, on the clock of the person.
        ``key``: made by the device for this answer. With one already saved, the ratings no longer move.
        ``waiting``: see `Final.choose_duel`."""
        if key and (known := self._id_of(db, user_id=user_id, key=key)):
            final = self._open_final(db, user_id)
            now = tuple(final.ratings.get(t, TrackRating()).rating for t in (track_a_id, track_b_id))
            return self._answer(db, known, now, now, final, None, waiting)
        pair, erased = (track_a_id, track_b_id), None
        if track_a_id == track_b_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tracks must be distinct")
        if replaces is not None:
            erased = self._erase(db, user_id=user_id, comparison_id=replaces)
            if (erased.track_a_id, erased.track_b_id) != pair:
                pair = self._numbers_of_today(db, user_id, pair)
            if (erased.track_a_id, erased.track_b_id) != pair:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not the same duel")
        final = self._open_final(db, user_id)
        if not final.ratings.keys() >= {*pair}:
            pair = self._numbers_of_today(db, user_id, pair)
        # A finalist that lost its place while its duel was on screen is still in a ranking: the answer counts.
        if not final.ratings.keys() >= {*pair}:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in your final")

        duel = Duel(*pair, result)
        after = Final(final.contenders, [*final.duels, duel])
        if after.is_over and not final.is_over:
            after = Final(final.contenders, [*final.duels, Duel(*pair, result, is_last=True)])
        saved = FinalComparison(
            user_id=user_id,
            track_a_id=pair[0],
            track_b_id=pair[1],
            result=result,
            key=key,
            is_last=after.duels[-1].is_last,
        )
        db.add(saved)
        counted = (result != SKIPPED) - (erased is not None and erased.result != SKIPPED)
        activity_service.answered(db, user_id=user_id, duels=counted)
        daily_service.count(db, user_id=user_id, duels=counted, day=day)
        db.flush()
        comparison_id = saved.comparison_id
        db.commit()

        before = [final.ratings[t].rating for t in pair]
        move = None
        if result == SKIPPED:
            shown = before
        else:
            # Before the ratings of the pair are held back: the final shows them as they are.
            move = find_move(final.standing(), after.standing(), after.played, pair, ANSWERS[result])
            keep_direction(Ranking(after.ratings), pair, ANSWERS[result], before)
            shown = [after.ratings[t].rating for t in pair]
        return self._answer(db, comparison_id, before, shown, after, move, waiting)

    def _answer(
        self,
        db: Session,
        comparison_id: int,
        before: Sequence[float],
        shown: Sequence[float],
        final: Final,
        move: Move | None,
        waiting: Sequence[PairKey],
    ) -> SavedAnswer:
        """With the next duel, unless one of its previews would have to be asked for."""
        duel, tracks = self._next_duel(db, final, waiting, also=[p.track_id for p in move.around] if move else ())
        playable = is_playable(duel.track_a) and is_playable(duel.track_b)
        return SavedAnswer(comparison_id, tuple(before), tuple(shown), final, duel if playable else None, move, tracks)

    @staticmethod
    def _numbers_of_today(db: Session, user_id: int, pair: tuple[int, int]) -> tuple[int, int]:
        """A phone may answer with the number that a song had before Deezer gave it another one."""
        former = select(PlaylistTrack.former_track_id, PlaylistTrack.track_id).join(Playlist)
        today = dict(
            db.execute(former.where(Playlist.user_id == user_id, PlaylistTrack.former_track_id.in_(pair))).all()
        )
        first, second = (today.get(t, t) for t in pair)
        return (first, second) if first != second else pair

    @staticmethod
    def _id_of(db: Session, *, user_id: int, key: str) -> int | None:
        return db.scalar(
            select(FinalComparison.comparison_id).where(FinalComparison.user_id == user_id, FinalComparison.key == key)
        )

    def undo_result(self, db: Session, *, user_id: int, comparison_id: int, day: date | None = None) -> None:
        """Erase the last duel of this person in their final."""
        erased = self._erase(db, user_id=user_id, comparison_id=comparison_id)
        if erased.result != SKIPPED:
            was = activity_service.day_of(erased.created_at)
            activity_service.played(db, user_id=user_id, duels=-1, day=was)
            daily_service.count(db, user_id=user_id, duels=-1, day=day or was)
        db.commit()

    @staticmethod
    def _erase(db: Session, *, user_id: int, comparison_id: int) -> FinalComparison:
        """Without the commit. Gives what it was."""
        latest = db.scalar(
            select(FinalComparison)
            .where(FinalComparison.user_id == user_id, FinalComparison.comparison_id >= comparison_id)
            .order_by(FinalComparison.comparison_id.desc())
            .limit(1)
            .with_for_update()
        )
        if not latest:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Duel not found")
        if latest.comparison_id != comparison_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Too late to undo: another duel was played since"
            )
        db.delete(latest)
        db.flush()
        return latest
