from __future__ import annotations

from collections import Counter

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.services.deezer_service import DeezerService
from app.services.elo_service import EloService, EloUpdateInput
from app.services.matchmaking_service import MatchmakingCandidate, MatchmakingService, _canonical_pair_key
from app.services.playlist_service import accessible_to
from app.services.preview_service import PreviewService


class MatchupService:
    def _get_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> Playlist:
        playlist = db.scalar(select(Playlist).where(accessible_to(user_id), Playlist.playlist_id == playlist_id))
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        return playlist

    def get_next_matchup(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        recent_window: int = 50,
        deezer: DeezerService,
    ) -> tuple[PlaylistTrack, PlaylistTrack]:
        playlist = self._get_playlist(db, user_id=user_id, playlist_id=playlist_id)

        pts = list(
            db.scalars(
                select(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.hidden.is_(None))
                .options(joinedload(PlaylistTrack.track))
            )
        )
        if len(pts) < 2:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not enough tracks to rank")

        recent = list(
            db.scalars(
                select(Comparison)
                .where(Comparison.playlist_id == playlist_id)
                .order_by(Comparison.created_at.desc())
                .limit(recent_window)
            )
        )
        counts = Counter(_canonical_pair_key(c.track_a_id, c.track_b_id) for c in recent)

        candidates = [
            MatchmakingCandidate(track_id=pt.track_id, elo_rating=pt.elo_rating, matches_played=pt.matches_played)
            for pt in pts
        ]
        matchup = MatchmakingService.select_matchup(candidates, recent_pair_counts=counts)
        if not matchup:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No matchup available")

        a_id, b_id = matchup[0].track_id, matchup[1].track_id
        pt_a = next(pt for pt in pts if pt.track_id == a_id)
        pt_b = next(pt for pt in pts if pt.track_id == b_id)

        PreviewService().ensure_playable(db, playlist=playlist, tracks=(pt_a.track, pt_b.track), deezer=deezer)
        return pt_a, pt_b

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

        self._get_playlist(db, user_id=user_id, playlist_id=playlist_id)

        # Both rows are locked until the commit: an answer sent at the same time from another tab waits, then
        # starts from the new ratings. Always in the same order, so that two answers cannot block each other.
        locked = db.scalars(
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id.in_((track_a_id, track_b_id)))
            .order_by(PlaylistTrack.track_id)
            .with_for_update()
        )
        pts = {pt.track_id: pt for pt in locked}
        pt_a, pt_b = pts.get(track_a_id), pts.get(track_b_id)
        # A track gone from Deezer while its duel was on screen keeps its rating: the answer still counts.
        if not pt_a or not pt_b or "removed" in (pt_a.hidden, pt_b.hidden):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")

        rating_a_before = float(pt_a.elo_rating)
        rating_b_before = float(pt_b.elo_rating)

        update = EloService.update_ratings(
            EloUpdateInput(
                rating_a=rating_a_before,
                rating_b=rating_b_before,
                matches_played_a=int(pt_a.matches_played),
                matches_played_b=int(pt_b.matches_played),
                result=result,
            )
        )

        pt_a.elo_rating = float(update.rating_a_after)
        pt_b.elo_rating = float(update.rating_b_after)
        pt_a.matches_played = int(pt_a.matches_played) + 1
        pt_b.matches_played = int(pt_b.matches_played) + 1

        if result == "A":
            pt_a.wins = int(pt_a.wins) + 1
            pt_b.losses = int(pt_b.losses) + 1
        elif result == "B":
            pt_b.wins = int(pt_b.wins) + 1
            pt_a.losses = int(pt_a.losses) + 1
        else:
            pt_a.draws = int(pt_a.draws) + 1
            pt_b.draws = int(pt_b.draws) + 1

        comparison = Comparison(
            playlist_id=playlist_id,
            user_id=user_id,
            track_a_id=track_a_id,
            track_b_id=track_b_id,
            result=result,
            rating_a_before=rating_a_before,
            rating_b_before=rating_b_before,
            rating_a_after=float(update.rating_a_after),
            rating_b_after=float(update.rating_b_after),
        )

        db.add_all([pt_a, pt_b, comparison])
        db.commit()
        db.refresh(comparison)
        return comparison
