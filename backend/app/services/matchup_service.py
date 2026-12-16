from __future__ import annotations

import logging
from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.ranking import SESSION_GAP
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.services.deezer_service import DeezerService
from app.services.demo_service import DemoDeezer
from app.services.elo_service import EloService, EloUpdateInput
from app.services.matchmaking_service import (
    DuelSession,
    MatchmakingCandidate,
    MatchmakingService,
    PairKey,
    _canonical_pair_key,
)
from app.services.playlist_service import PlaylistService, accessible_to
from app.services.preview_service import PreviewService, is_stale

logger = logging.getLogger(__name__)

# Nobody plays this long without a break: only bounds the query.
SESSION_MAX_AGE = timedelta(days=1)
# How far back a pair that already met is avoided.
RECENT_DUELS = 50


@dataclass(frozen=True)
class NextDuel:
    track_a: PlaylistTrack
    track_b: PlaylistTrack
    # This person has had their dose of the playlist for now.
    dose_done: bool


@dataclass(frozen=True)
class AfterAnswer:
    """What the page shows once an answer is saved. Null: to be asked for with its own request."""

    nb_comparisons: int | None = None
    placement_progress: float | None = None
    next_duel: NextDuel | None = None


def _count_result(pt_a: PlaylistTrack, pt_b: PlaylistTrack, result: str, by: int) -> None:
    """Adds a duel to the figures of both tracks, or takes it back with ``by=-1``."""
    pt_a.matches_played += by
    pt_b.matches_played += by
    if result == "A":
        pt_a.wins += by
        pt_b.losses += by
    elif result == "B":
        pt_b.wins += by
        pt_a.losses += by
    else:
        pt_a.draws += by
        pt_b.draws += by


class MatchupService:
    @staticmethod
    def _current_session(db: Session, *, user_id: int, playlist_id: int, matches_played: dict[int, int]) -> DuelSession:
        """The last duels of this person here, up to the first break longer than ``SESSION_GAP``."""
        later = datetime.now(UTC)
        rows = db.execute(
            select(Comparison.track_a_id, Comparison.track_b_id, Comparison.created_at)
            .where(
                Comparison.playlist_id == playlist_id,
                Comparison.user_id == user_id,
                Comparison.created_at > later - SESSION_MAX_AGE,
            )
            .order_by(Comparison.created_at.desc(), Comparison.comparison_id.desc())
        )
        duels: list[PairKey] = []
        for track_a_id, track_b_id, created_at in rows:
            played_at = created_at if created_at.tzinfo else created_at.replace(tzinfo=UTC)  # SQLite, in the tests
            if later - played_at > SESSION_GAP:
                break
            duels.append((track_a_id, track_b_id))
            later = played_at
        return DuelSession(duels[::-1], matches_played)

    @staticmethod
    def _candidates(db: Session, *, playlist_id: int) -> list[MatchmakingCandidate]:
        """The tracks in the ranking, best first, without what describes them."""
        rows = db.execute(
            select(PlaylistTrack.track_id, PlaylistTrack.elo_rating, PlaylistTrack.matches_played)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
            .order_by(*RANKING_ORDER)
        )
        return [MatchmakingCandidate(*row) for row in rows]

    def _choose_duel(
        self, db: Session, *, user_id: int, playlist_id: int, candidates: list[MatchmakingCandidate]
    ) -> NextDuel:
        """Only the two chosen tracks are loaded whole."""
        recent = db.execute(
            select(Comparison.track_a_id, Comparison.track_b_id)
            .where(Comparison.playlist_id == playlist_id)
            .order_by(Comparison.created_at.desc())
            .limit(RECENT_DUELS)
        )
        matches_played = {c.track_id: c.matches_played for c in candidates}
        session = self._current_session(db, user_id=user_id, playlist_id=playlist_id, matches_played=matches_played)
        pair = MatchmakingService.select_matchup(
            candidates,
            recent_pair_counts=Counter(_canonical_pair_key(a, b) for a, b in recent),
            session=session,
        )
        if not pair:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not enough tracks to rank")

        a_id, b_id = (c.track_id for c in pair)
        chosen = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id.in_((a_id, b_id)))
            .options(joinedload(PlaylistTrack.track))
        )
        pts = {pt.track_id: pt for pt in chosen}
        return NextDuel(pts[a_id], pts[b_id], dose_done=session.pauses_before(a_id, b_id))

    def get_next_matchup(self, db: Session, *, user_id: int, playlist_id: int, deezer: DeezerService) -> NextDuel:
        """The next duel, with previews that play now: it may wait for Deezer."""
        playlist = PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
        candidates = self._candidates(db, playlist_id=playlist_id)
        if not candidates and playlist.nb_tracks:
            # Never opened: its tracks come from the copy of the demo, unlike previews, which must be fresh.
            PlaylistService().load_tracks(db, playlist=playlist, deezer=DemoDeezer())
            candidates = self._candidates(db, playlist_id=playlist_id)
        duel = self._choose_duel(db, user_id=user_id, playlist_id=playlist_id, candidates=candidates)
        PreviewService().ensure_playable(
            db,
            source=(playlist.kind, playlist.deezer_id),
            tracks=(duel.track_a.track, duel.track_b.track),
            deezer=deezer,
        )
        return duel

    def after_answer(self, db: Session, *, user_id: int, playlist_id: int) -> AfterAnswer:
        """
        For the request that just saved an answer. Never raises, since the answer counts whatever happens here, and
        never waits for Deezer, since the result is not on screen yet: a duel without its previews is left out.
        """
        try:
            nb_comparisons, placement_progress = db.execute(
                select(Playlist.nb_comparisons, Playlist.placement_progress).where(Playlist.playlist_id == playlist_id)
            ).one()
            candidates = self._candidates(db, playlist_id=playlist_id)
            duel = self._choose_duel(db, user_id=user_id, playlist_id=playlist_id, candidates=candidates)
            playable = not (is_stale(duel.track_a.track) or is_stale(duel.track_b.track))
            return AfterAnswer(nb_comparisons, placement_progress, duel if playable else None)
        except Exception:
            logger.exception("No duel after an answer in playlist %s", playlist_id)
            return AfterAnswer()

    @staticmethod
    def _lock_tracks(
        db: Session, *, user_id: int, playlist_id: int, track_ids: tuple[int, int]
    ) -> tuple[PlaylistTrack, PlaylistTrack]:
        """
        Both tracks, in a playlist this person ranks, locked until the commit: an answer sent at the same time from
        another tab waits, then starts from the new ratings. Always in the same order, so that two answers cannot
        block each other.
        """
        locked = db.scalars(
            select(PlaylistTrack)
            .where(
                PlaylistTrack.playlist_id == playlist_id,
                PlaylistTrack.track_id.in_(track_ids),
                PlaylistTrack.playlist.has(accessible_to(user_id)),
            )
            .order_by(PlaylistTrack.track_id)
            .with_for_update()
        )
        pts = {pt.track_id: pt for pt in locked}
        if len(pts) < 2:
            # Says so if it is the playlist that is missing.
            PlaylistService().get_playlist(db, user_id=user_id, playlist_id=playlist_id)
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")
        return pts[track_ids[0]], pts[track_ids[1]]

    def submit_result(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        track_a_id: int,
        track_b_id: int,
        result: str,
    ) -> Comparison:
        if result not in ("A", "B", "D"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid result")
        if track_a_id == track_b_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tracks must be distinct")

        pt_a, pt_b = self._lock_tracks(db, user_id=user_id, playlist_id=playlist_id, track_ids=(track_a_id, track_b_id))
        # A track gone from Deezer while its duel was on screen keeps its rating: the answer still counts.
        if "removed" in (pt_a.hidden, pt_b.hidden):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")

        update = EloService.update_ratings(
            EloUpdateInput(
                rating_a=pt_a.elo_rating,
                rating_b=pt_b.elo_rating,
                matches_played_a=pt_a.matches_played,
                matches_played_b=pt_b.matches_played,
                result=result,
            )
        )
        comparison = Comparison(
            playlist_id=playlist_id,
            user_id=user_id,
            track_a_id=track_a_id,
            track_b_id=track_b_id,
            result=result,
            rating_a_before=pt_a.elo_rating,
            rating_b_before=pt_b.elo_rating,
            rating_a_after=update.rating_a_after,
            rating_b_after=update.rating_b_after,
        )
        pt_a.elo_rating, pt_b.elo_rating = update.rating_a_after, update.rating_b_after
        _count_result(pt_a, pt_b, result, by=1)

        db.add(comparison)
        db.flush()
        # Out of the session, it keeps its values after the commit instead of being read again.
        db.expunge(comparison)
        db.commit()
        return comparison

    def undo_result(self, db: Session, *, user_id: int, comparison_id: int) -> None:
        """Erase the last duel of this person in its playlist: both tracks are as if it had never been played."""
        # Locked, so that a second click waits, then finds nothing left to undo.
        comparison = db.scalar(
            select(Comparison)
            .where(Comparison.comparison_id == comparison_id, Comparison.user_id == user_id)
            .with_for_update()
        )
        if not comparison:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Duel not found")
        playlist_id = comparison.playlist_id
        track_ids = (comparison.track_a_id, comparison.track_b_id)
        # Same locks as an answer: nobody can play these tracks between the check below and the commit.
        pt_a, pt_b = self._lock_tracks(db, user_id=user_id, playlist_id=playlist_id, track_ids=track_ids)

        # A later duel on one of these tracks started from the ratings this one gave.
        later = db.scalar(
            select(Comparison.comparison_id)
            .where(
                Comparison.playlist_id == playlist_id,
                Comparison.comparison_id > comparison_id,
                or_(
                    Comparison.user_id == user_id,
                    Comparison.track_a_id.in_(track_ids),
                    Comparison.track_b_id.in_(track_ids),
                ),
            )
            .limit(1)
        )
        if later:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Too late to undo: another duel was played since"
            )

        pt_a.elo_rating = comparison.rating_a_before
        pt_b.elo_rating = comparison.rating_b_before
        _count_result(pt_a, pt_b, comparison.result, by=-1)

        db.delete(comparison)
        db.commit()
