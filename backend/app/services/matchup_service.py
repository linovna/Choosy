from __future__ import annotations

import logging
import random
from collections import Counter
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, func, literal_column, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.ranking import PERIOD, RECORDS, SESSION_GAP, SKIP_REST
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.playlist_voice import PlaylistVoice
from app.models.track import Track
from app.services import activity_service, figures_service
from app.services.access import accessible_to
from app.services.deezer_service import DeezerService
from app.services.demo_service import DemoDeezer
from app.services.matchmaking_service import DuelSession, MatchmakingCandidate, MatchmakingService, PairKey, to_rest
from app.services.mix_service import MixKind, MixService
from app.services.move_service import Move, Standing, find_move
from app.services.playlist_service import PlaylistService
from app.services.preview_service import PreviewService, is_playable
from app.services.rating_service import (
    SPREAD,
    Ranking,
    Tally,
    TrackRating,
    Voice,
    keep_direction,
    refit,
    refit_pair,
    start_period,
)
from app.services.skin_service import SkinService

logger = logging.getLogger(__name__)

# Nobody plays this long without a break: only bounds the query.
SESSION_MAX_AGE = timedelta(days=1)

SKIPPED = "S"
UNDO_SWEEPS = 30
ANSWERS = {"A+": 2, "A": 1, "D": 0, "B": -1, "B+": -2}
MONTH = timedelta(days=365.25 / 12)


@dataclass(frozen=True)
class NextDuel:
    track_a: PlaylistTrack
    track_b: PlaylistTrack
    # This person has had their dose of the playlist for now.
    dose_done: bool


@dataclass(frozen=True)
class SavedDuel:
    comparison: Comparison
    # None for a skipped duel.
    move: Move | None
    # It gave the ranking its first record.
    is_finished: bool = False


@dataclass(frozen=True)
class AfterAnswer:
    """What the page shows once an answer is saved. Null: to be asked for with its own request."""

    nb_comparisons: int | None = None
    placement_progress: float | None = None
    nb_rounds: int | None = None
    record_progress: float | None = None
    next_duel: NextDuel | None = None
    # Those of the `Move` and of the next duel, by id.
    moved_tracks: dict[int, Track] | None = None


class MatchupService:
    @staticmethod
    def _current_session(
        db: Session, *, user_id: int, playlist_id: int, matches_played: Counter[int], waiting: Sequence[PairKey] = ()
    ) -> tuple[DuelSession, set[int]]:
        """The last duels of this person here, up to the first break longer than ``SESSION_GAP``.

        One that was skipped counts until then, ``matches_played`` included, since both tracks were heard. Gives also
        the tracks to leave alone for a while. ``waiting``: duels on the device, not answered yet, oldest first. They
        count as played.
        """
        later = datetime.now(UTC)
        rows = db.execute(
            select(Comparison.track_a_id, Comparison.track_b_id, Comparison.created_at, Comparison.result)
            .where(
                Comparison.playlist_id == playlist_id,
                Comparison.user_id == user_id,
                Comparison.created_at > later - SESSION_MAX_AGE,
            )
            .order_by(Comparison.created_at.desc(), Comparison.comparison_id.desc())
        )
        duels: list[PairKey] = []
        resting: set[int] = set()
        for track_a_id, track_b_id, created_at, result in rows:
            played_at = _aware(created_at)
            if later - played_at > SESSION_GAP:
                break
            duels.append((track_a_id, track_b_id))
            if result == SKIPPED:
                if len(duels) <= SKIP_REST:
                    resting.update((track_a_id, track_b_id))
                matches_played.update({track_a_id, track_b_id} & matches_played.keys())
            later = played_at
        nb_tracks = len(matches_played)
        waiting = [pair for pair in waiting if matches_played.keys() >= {*pair}]
        matches_played.update(track_id for pair in waiting for track_id in pair)
        return DuelSession([*duels[::-1], *waiting], matches_played), to_rest(resting, waiting, nb_tracks)

    @staticmethod
    def _candidates(db: Session, *, playlist_id: int) -> list[MatchmakingCandidate]:
        """The tracks in the ranking, without what describes them."""
        rows = db.execute(
            select(PlaylistTrack.track_id, PlaylistTrack.elo_rating, PlaylistTrack.matches_played).where(
                PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None)
            )
        )
        return [MatchmakingCandidate(*row) for row in rows]

    def _choose_duel(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        candidates: list[MatchmakingCandidate],
        waiting: Sequence[PairKey] = (),
        also: Collection[int] = (),
    ) -> tuple[NextDuel, dict[int, Track]]:
        """Only the two chosen tracks are loaded whole, with those asked for in ``also``: one trip for all of them."""
        matches_played = Counter({c.track_id: c.matches_played for c in candidates})
        session, resting = self._current_session(
            db, user_id=user_id, playlist_id=playlist_id, matches_played=matches_played, waiting=waiting
        )
        candidates = [replace(c, matches_played=matches_played[c.track_id]) for c in candidates]

        def meetings_of(track_id: int) -> dict[int, int]:
            """With each other track, since the beginning and whoever played."""
            other = case((Comparison.track_a_id == track_id, Comparison.track_b_id), else_=Comparison.track_a_id)
            met = select(other, func.count()).where(
                Comparison.playlist_id == playlist_id,
                or_(Comparison.track_a_id == track_id, Comparison.track_b_id == track_id),
            )
            # By its place: a repeated expression would carry its own parameters, and PostgreSQL would not match them.
            return {opponent: times for opponent, times in db.execute(met.group_by(literal_column("1")))}

        pair = MatchmakingService.select_matchup(candidates, meetings_of, session=session, resting=resting)
        if not pair:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not enough tracks to rank")

        # The side is drawn: the choice above always gives the track that is due first.
        a_id, b_id = random.sample([c.track_id for c in pair], 2)
        chosen = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id.in_({a_id, b_id, *also}))
            .options(joinedload(PlaylistTrack.track))
        )
        pts = {pt.track_id: pt for pt in chosen}
        duel = NextDuel(pts[a_id], pts[b_id], dose_done=session.pauses_before(a_id, b_id))
        return duel, {track_id: pt.track for track_id, pt in pts.items()}

    def get_next_matchup(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        deezer: DeezerService,
        waiting: Sequence[PairKey] = (),
    ) -> NextDuel:
        """The next duel, with previews that play now: it may wait for Deezer. ``waiting``: see `_current_session`."""
        playlist = PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        candidates = self._candidates(db, playlist_id=playlist_id)
        if not candidates and playlist.nb_tracks:
            # Never opened: its tracks come from the copy of the demo, unlike previews, which must be fresh.
            PlaylistService().load_tracks(db, playlist=playlist, deezer=DemoDeezer())
            candidates = self._candidates(db, playlist_id=playlist_id)
        duel, _ = self._choose_duel(
            db, user_id=user_id, playlist_id=playlist_id, candidates=candidates, waiting=waiting
        )
        PreviewService().ensure_playable(
            db,
            source=(playlist.kind, playlist.deezer_id),
            tracks=(duel.track_a.track, duel.track_b.track),
            deezer=deezer,
        )
        return duel

    def get_next_in_mix(
        self,
        db: Session,
        *,
        user_id: int,
        kind: MixKind,
        after: int | None,
        deezer: DeezerService,
        waiting: Sequence[tuple[int, PairKey]] = (),
    ) -> tuple[NextDuel, list[MixKind]]:
        """The next duel of a mix, and the kinds of mix there are for this person. ``waiting``: the duels on the device,
        not answered yet, oldest first, each with its ranking. ``after``: the ranking alone, for a single one."""
        mix = MixService.load(db, user_id=user_id)
        source = mix.choose(kind, after=[ranking for ranking, _ in waiting] or ([] if after is None else [after]))
        duel = self.get_next_matchup(
            db,
            user_id=user_id,
            playlist_id=source.playlist_id,
            deezer=deezer,
            waiting=[pair for ranking, pair in waiting if ranking == source.playlist_id],
        )
        return duel, mix.kinds

    def after_answer(
        self, db: Session, *, user_id: int, playlist_id: int, move: Move | None, waiting: Sequence[PairKey] = ()
    ) -> AfterAnswer:
        """
        For the request that just saved an answer. Never raises, since the answer counts whatever happens here, and
        never waits for Deezer, since the result is not on screen yet: a duel without its previews is left out.
        """
        try:
            *figures, owner_id, mixed_skin = db.execute(
                select(
                    Playlist.nb_comparisons,
                    Playlist.placement_progress,
                    Playlist.nb_rounds,
                    Playlist.record_progress,
                    Playlist.user_id,
                    Playlist.mixed_skin,
                ).where(Playlist.playlist_id == playlist_id)
            ).one()
            if mixed_skin is None and move:
                # From its first duel on, for the moment it wins its record.
                SkinService.give_one_of_each(db, user_id=owner_id)
            candidates = self._candidates(db, playlist_id=playlist_id)
            moved = [p.track_id for p in move.around] if move else []
            duel, tracks = self._choose_duel(
                db, user_id=user_id, playlist_id=playlist_id, candidates=candidates, waiting=waiting, also=moved
            )
            playable = is_playable(duel.track_a.track) and is_playable(duel.track_b.track)
            return AfterAnswer(*figures, duel if playable else None, tracks)
        except Exception:
            logger.exception("No duel after an answer in playlist %s", playlist_id)
            return AfterAnswer()

    def submit_result(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        track_a_id: int,
        track_b_id: int,
        result: str,
        first_heard: str | None = None,
        replaces: int | None = None,
        key: str | None = None,
    ) -> SavedDuel:
        """``replaces``: the last duel of this person, which this answer takes the place of, or nothing changes.
        ``key``: made by the device for this answer. With one already saved, gives what was saved, without its move."""
        if track_a_id == track_b_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tracks must be distinct")

        playlist, pts = self._lock_tracks(db, user_id=user_id, playlist_id=playlist_id)
        # Read under the lock: the same answer sent twice at once waited.
        if key and (saved := self._saved(db, user_id=user_id, key=key)):
            return SavedDuel(saved, None)
        pair = (track_a_id, track_b_id)
        # A track gone from Deezer while its duel was on screen keeps its rating: the answer still counts.
        if any(track_id not in pts or pts[track_id].hidden == "removed" for track_id in pair):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")

        erased = None
        if replaces is not None:
            erased = self._erase(db, playlist, pts, user_id=user_id, comparison_id=replaces)
            if (erased.track_a_id, erased.track_b_id) != pair:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not the same duel")

        voices = self._voices(db, playlist_id)
        mine = self._voice_of(db, voices, user_id=user_id, playlist_id=playlist_id)

        rounds = playlist.nb_rounds
        before = after = [pts[track_id].elo_rating for track_id in pair]
        move = None
        if result != SKIPPED:
            # What the person saw before the first answer: erasing a duel does not bring it back to the point.
            seen = dict(zip(pair, (erased.rating_a_before, erased.rating_b_before), strict=True)) if erased else {}
            standing = self._standing(pts, seen)
            after = self._learn(db, playlist, pts, voices, mine.voice_id, pair, result)
            # From the ratings as they are saved: at the end of a round, all of them were just computed again.
            played = {track_id: pt.matches_played for track_id, pt in pts.items()}
            move = find_move(standing, self._standing(pts), played, pair, ANSWERS[result])
        if erased:
            before = [erased.rating_a_before, erased.rating_b_before]
        comparison = Comparison(
            playlist_id=playlist_id,
            user_id=user_id,
            voice_id=mine.voice_id,
            track_a_id=track_a_id,
            track_b_id=track_b_id,
            result=result,
            first_heard=first_heard,
            key=key,
            rating_a_before=before[0],
            rating_b_before=before[1],
            rating_a_after=after[0],
            rating_b_after=after[1],
        )
        db.add(comparison)
        # In the place of another, it is the same duel of the same day, unless one of the two was skipped.
        counted = (result != SKIPPED) - (erased is not None and erased.result != SKIPPED)
        activity_service.played(db, user_id=user_id, duels=counted)
        figures_service.duels_played(db, playlist, pts.values())
        db.flush()
        # Out of the session, it keeps its values after the commit instead of being read again.
        db.expunge(comparison)
        is_finished = rounds < RECORDS["gold"] <= playlist.nb_rounds
        db.commit()
        return SavedDuel(comparison, move, is_finished)

    @staticmethod
    def _standing(pts: dict[int, PlaylistTrack], seen: dict[int, float] | None = None) -> Standing:
        """The ranking, in `RANKING_ORDER`. ``seen``: ratings to take instead of those of today."""
        ratings = {i: (seen or {}).get(i, pt.elo_rating) for i, pt in pts.items() if pt.hidden is None}
        return sorted(ratings.items(), key=lambda row: (-row[1], pts[row[0]].position, row[0]))

    @staticmethod
    def _saved(db: Session, *, user_id: int, key: str) -> Comparison | None:
        return db.scalar(select(Comparison).where(Comparison.user_id == user_id, Comparison.key == key))

    def _learn(
        self,
        db: Session,
        playlist: Playlist,
        pts: dict[int, PlaylistTrack],
        voices: dict[int, PlaylistVoice],
        voice_id: int,
        pair: tuple[int, int],
        result: str,
    ) -> list[float]:
        """The ratings after one more answer. Gives those of the pair, as the person is about to see them move."""
        now = datetime.now(UTC)
        self._close_period(db, playlist, pts, voices, now)
        playlist.period_started_at = playlist.period_started_at or now
        whole = len(voices) > 1 or self._ends_round(playlist)
        tallies = self._tallies(db, playlist, None if whole else pair)
        return self._add(playlist, pts, voices, Tally(voice_id, *pair, ANSWERS[result]), tallies, now)

    @staticmethod
    def _ends_round(playlist: Playlist) -> bool:
        """Whether the next duel does. A round: one duel per track on average."""
        return 2 * (playlist.since_refit + 1) >= playlist.nb_tracks

    def _add(
        self,
        playlist: Playlist,
        pts: dict[int, PlaylistTrack],
        voices: dict[int, PlaylistVoice],
        duel: Tally,
        tallies: list[Tally],
        now: datetime,
    ) -> list[float]:
        """``tallies``: the duels before this one, which joins them: at least those of its two tracks, or all of them
        when several people rank or a round ends."""
        pair, answer = (duel.first, duel.second), duel.answer
        before = [pts[track_id].elo_rating for track_id in pair]
        self._count([pts[track_id] for track_id in pair], answer, 1)
        shared, round_over = len(voices) > 1, self._ends_round(playlist)
        playlist.since_refit += 1
        tallies.append(duel)
        ranking = self._ranking(playlist, pts, voices, now)
        if shared:
            refit(ranking, tallies)
            keep_direction(ranking, pair, answer, before)
        else:
            refit_pair(ranking, pair, answer, [t for t in tallies if {t.first, t.second} & {*pair}])
        after = [ranking.tracks[track_id].rating for track_id in pair]
        if round_over:
            if not shared:
                refit(ranking, tallies)
            playlist.since_refit = 0
        self._save(ranking, playlist, pts, voices)
        return after

    def add_duels(self, db: Session, *, user_id: int, playlist_id: int, duels: Iterable[Comparison]) -> None:
        """Duels that this person played in another ranking of the same music, in their order, as if they came after
        those of this one: none was put away, and the history goes on from where it was. They keep their dates. Those
        with a track that this ranking never had are left out. The caller commits."""
        playlist, pts = self._lock_tracks(db, user_id=user_id, playlist_id=playlist_id)
        duels = [duel for duel in duels if pts.keys() >= {duel.track_a_id, duel.track_b_id}]
        if not duels:
            return
        voices = self._voices(db, playlist_id)
        mine = self._voice_of(db, voices, user_id=user_id, playlist_id=playlist_id)
        now = datetime.now(UTC)
        self._close_period(db, playlist, pts, voices, now)
        playlist.period_started_at = playlist.period_started_at or _aware(duels[0].created_at)
        tallies = self._tallies(db, playlist)
        nb_known = len(tallies)
        for duel in duels:
            pair = duel.track_a_id, duel.track_b_id
            before = after = [pts[track_id].elo_rating for track_id in pair]
            if duel.result != SKIPPED:
                answer = Tally(mine.voice_id, *pair, ANSWERS[duel.result])
                after = self._add(playlist, pts, voices, answer, tallies, now)
            db.add(
                Comparison(
                    playlist_id=playlist_id,
                    user_id=user_id,
                    voice_id=mine.voice_id,
                    track_a_id=duel.track_a_id,
                    track_b_id=duel.track_b_id,
                    result=duel.result,
                    first_heard=duel.first_heard,
                    key=duel.key,
                    rating_a_before=before[0],
                    rating_b_before=before[1],
                    rating_a_after=after[0],
                    rating_b_after=after[1],
                    created_at=duel.created_at,
                )
            )
        if len(tallies) > nb_known:
            # Longer than after an answer: many came at once.
            ranking = self._ranking(playlist, pts, voices, now)
            refit(ranking, tallies, sweeps=UNDO_SWEEPS)
            playlist.since_refit = 0
            self._save(ranking, playlist, pts, voices)
        figures_service.duels_played(db, playlist, pts.values())
        db.flush()

    def undo_result(self, db: Session, *, user_id: int, comparison_id: int) -> None:
        """Erase the last duel of this person in its playlist: the ratings are computed again without it."""
        playlist_id = db.scalar(
            select(Comparison.playlist_id).where(
                Comparison.comparison_id == comparison_id, Comparison.user_id == user_id
            )
        )
        if playlist_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Duel not found")
        playlist, pts = self._lock_tracks(db, user_id=user_id, playlist_id=playlist_id)
        erased = self._erase(db, playlist, pts, user_id=user_id, comparison_id=comparison_id)
        if erased.result != SKIPPED:
            activity_service.played(db, user_id=user_id, duels=-1, day=activity_service.day_of(erased.created_at))
        figures_service.duels_played(db, playlist, pts.values())
        db.commit()

    def _erase(
        self, db: Session, playlist: Playlist, pts: dict[int, PlaylistTrack], *, user_id: int, comparison_id: int
    ) -> Comparison:
        """Takes the last duel of this person out of a locked playlist, without the commit. Gives what it was."""
        playlist_id = playlist.playlist_id
        # Read under the lock: a second click waited, and finds nothing left to undo.
        comparison = db.get(Comparison, comparison_id)
        if not comparison or (comparison.user_id, comparison.playlist_id) != (user_id, playlist_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Duel not found")

        later = db.scalar(
            select(Comparison.comparison_id)
            .where(
                Comparison.playlist_id == playlist_id,
                Comparison.user_id == user_id,
                Comparison.comparison_id > comparison_id,
            )
            .limit(1)
        )
        if later or comparison_id <= playlist.put_away_up_to:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Too late to undo: another duel was played since"
            )

        result, pair = comparison.result, (comparison.track_a_id, comparison.track_b_id)
        db.delete(comparison)
        db.flush()
        if result != SKIPPED:
            self._count([pts[track_id] for track_id in pair], ANSWERS[result], -1)
            voices = self._voices(db, playlist_id)
            ranking = self._ranking(playlist, pts, voices, datetime.now(UTC))
            tallies = self._tallies(db, playlist)
            if not tallies:
                ranking.spread = SPREAD
            # Longer than after an answer: nothing should remain of the duel.
            refit(ranking, tallies, sweeps=UNDO_SWEEPS)
            playlist.since_refit = 0
            self._save(ranking, playlist, pts, voices)
        return comparison

    # --- The ratings, between the database and the pure calculation ---

    @staticmethod
    def _lock_tracks(db: Session, *, user_id: int, playlist_id: int) -> tuple[Playlist, dict[int, PlaylistTrack]]:
        """A playlist this person ranks, locked until the commit, and all its ratings.

        An answer sent at the same time, from another tab or by a friend, waits, then starts from the new ratings.
        Hidden tracks come too: their duels still teach something about the others.
        """
        playlist = db.scalar(
            select(Playlist)
            .where(accessible_to(user_id), Playlist.playlist_id == playlist_id)
            .with_for_update(key_share=True, of=Playlist)
            .execution_options(populate_existing=True)
        )
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        rows = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id)
            .execution_options(populate_existing=True)
        )
        return playlist, {pt.track_id: pt for pt in rows}

    @staticmethod
    def _voices(db: Session, playlist_id: int) -> dict[int, PlaylistVoice]:
        rows = db.scalars(select(PlaylistVoice).where(PlaylistVoice.playlist_id == playlist_id))
        return {voice.voice_id: voice for voice in rows}

    @staticmethod
    def _voice_of(db: Session, voices: dict[int, PlaylistVoice], *, user_id: int, playlist_id: int) -> PlaylistVoice:
        """That of this person among ``voices``, which it joins with their first duel."""
        mine = next((v for v in voices.values() if v.user_id == user_id), None)
        if mine is None:
            mine = PlaylistVoice(
                playlist_id=playlist_id, user_id=user_id, strong_gap=Voice.strong_gap, draw_gap=0.0, repeat=Voice.repeat
            )
            db.add(mine)
            db.flush()
            voices[mine.voice_id] = mine
        return mine

    @staticmethod
    def _tallies(db: Session, playlist: Playlist, pair: tuple[int, int] | None = None) -> list[Tally]:
        """The duels of the period, or only those of two tracks."""
        key = Comparison.voice_id, Comparison.track_a_id, Comparison.track_b_id, Comparison.result
        query = select(*key, func.count()).where(
            Comparison.playlist_id == playlist.playlist_id,
            Comparison.comparison_id > playlist.put_away_up_to,
            Comparison.result != SKIPPED,
        )
        if pair:
            query = query.where(or_(Comparison.track_a_id.in_(pair), Comparison.track_b_id.in_(pair)))
        return [
            Tally(voice_id, a_id, b_id, ANSWERS[result], count)
            for voice_id, a_id, b_id, result, count in db.execute(query.group_by(*key))
        ]

    @staticmethod
    def _ranking(
        playlist: Playlist, pts: dict[int, PlaylistTrack], voices: dict[int, PlaylistVoice], now: datetime
    ) -> Ranking:
        months = (now - _aware(playlist.period_started_at)) / MONTH if playlist.period_started_at else 0.0
        return Ranking(
            tracks={
                track_id: TrackRating(pt.elo_rating, pt.doubt, pt.start_rating, pt.start_doubt)
                for track_id, pt in pts.items()
                if pt.hidden is None or pt.matches_played
            },
            voices={voice_id: Voice(v.strong_gap, v.draw_gap, v.repeat) for voice_id, v in voices.items()},
            spread=playlist.spread,
            months=max(0.0, months),
        )

    @staticmethod
    def _save(
        ranking: Ranking, playlist: Playlist, pts: dict[int, PlaylistTrack], voices: dict[int, PlaylistVoice]
    ) -> None:
        playlist.spread = ranking.spread
        for track_id, track in ranking.tracks.items():
            pt = pts[track_id]
            pt.elo_rating, pt.doubt, pt.start_rating, pt.start_doubt = (
                track.rating,
                track.doubt,
                track.start,
                track.start_doubt,
            )
        for voice_id, voice in ranking.voices.items():
            row = voices[voice_id]
            row.strong_gap, row.draw_gap, row.repeat = voice.strong_gap, voice.draw_gap, voice.repeat

    def _close_period(
        self,
        db: Session,
        playlist: Playlist,
        pts: dict[int, PlaylistTrack],
        voices: dict[int, PlaylistVoice],
        now: datetime,
    ) -> None:
        """A year after the first duel of the period, its ratings become starting points.

        ``period_started_at`` is then the last duel they rest on: their doubt grows from there.
        """
        if not playlist.period_started_at or now - _aware(playlist.period_started_at) <= PERIOD:
            return
        first_at, last_at, last_id = db.execute(
            select(
                func.min(Comparison.created_at), func.max(Comparison.created_at), func.max(Comparison.comparison_id)
            ).where(
                Comparison.playlist_id == playlist.playlist_id,
                Comparison.comparison_id > playlist.put_away_up_to,
                Comparison.result != SKIPPED,
            )
        ).one()
        # The last duel of the period before may be much older than the first one of this period.
        if last_id is None or now - _aware(first_at) <= PERIOD:
            return
        ranking = self._ranking(playlist, pts, voices, _aware(last_at))
        refit(ranking, self._tallies(db, playlist))
        start_period(ranking)
        self._save(ranking, playlist, pts, voices)
        playlist.put_away_up_to, playlist.period_started_at, playlist.since_refit = last_id, last_at, 0

    @staticmethod
    def _count(pair: Iterable[PlaylistTrack], answer: int, by: int) -> None:
        """Adds a duel to the figures of both tracks, or takes it back with ``by=-1``."""
        for pt, side in zip(pair, (1, -1), strict=True):
            seen = side * answer
            pt.matches_played += by
            if seen > 0:
                pt.wins += by
            elif seen < 0:
                pt.losses += by
            else:
                pt.draws += by


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)  # SQLite, in the tests
