"""What is done about the people who were reported. The rules are in docs/social-rules.md."""

from __future__ import annotations

import logging
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.models.group import GroupProposal
from app.models.playlist import Playlist
from app.models.put_away import PutAway
from app.models.report import Report
from app.models.taste import TastePerson
from app.schemas.admin import ReportDetail, ReportedPerson
from app.schemas.social import UserSummary
from app.services import figures_service

logger = logging.getLogger(__name__)
# More would not be read at once: those handled leave room to the others.
SHOWN = 100


class ModerationService:
    def reported(self, db: Session) -> list[ReportedPerson]:
        """Those to decide on, the most reported first, then those who are suspended."""
        is_reported = select(Report.reported_id).where(Report.reported_id == AppUser.user_id).exists()
        people = db.scalars(
            select(AppUser)
            .where(or_(is_reported, AppUser.is_active.is_(False)))
            .order_by(AppUser.is_active.desc(), AppUser.user_id)
        ).all()
        reports: dict[int, list[ReportDetail]] = {person.user_id: [] for person in people}
        for report, reporter in db.execute(
            select(Report, AppUser)
            .join(AppUser, AppUser.user_id == Report.reporter_id)
            .where(Report.reported_id.in_(reports))
            .order_by(Report.created_at.desc())
        ):
            reports[report.reported_id].append(
                ReportDetail(
                    reporter=UserSummary.model_validate(reporter),
                    reason=report.reason,
                    details=report.details,
                    created_at=report.created_at,
                )
            )
        shown = sorted(people, key=lambda p: (not p.is_active, -len(reports[p.user_id])))[:SHOWN]
        return [
            ReportedPerson(person=UserSummary.model_validate(p), is_active=p.is_active, reports=reports[p.user_id])
            for p in shown
        ]

    def set_active(self, db: Session, *, code: str, is_active: bool) -> None:
        """Suspended, nobody finds this person nor counts their rankings. All comes back once restored."""
        user_id = self._find(db, code)
        figures_service.lock_rankings_of(db, user_id)
        user = db.get(AppUser, user_id, populate_existing=True)
        if user is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This account no longer exists")
        if not is_active and user.runs_choosy:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This person runs Choosy")
        user.is_active = is_active
        figures_service.recount(db, Playlist.user_id == user_id)
        # Back on the map of tastes at their next visit, once restored.
        db.execute(delete(TastePerson).where(TastePerson.user_id == user_id))
        db.commit()
        logger.info("Account %s %s", user_id, "restored" if is_active else "suspended")

    def dismiss(self, db: Session, *, code: str) -> None:
        """Handled: erases what was said of this person."""
        db.execute(delete(Report).where(Report.reported_id == self._find(db, code)))
        db.commit()

    def delete_music(self, db: Session, *, kind: Literal["album", "playlist"], deezer_id: int) -> None:
        """It goes with the ranking of everyone who has it. An album stays in the catalogue."""
        of_it = (Playlist.album_id if kind == "album" else Playlist.deezer_playlist_id) == deezer_id
        # All of them before the first one goes, always in this order: a duel being saved ends first.
        theirs = select(Playlist.playlist_id).where(of_it).order_by(Playlist.playlist_id)
        nb_rankings = len(db.scalars(theirs.with_for_update()).all())
        figures_service.delete_rankings(db, of_it)
        proposed = delete(GroupProposal).where(GroupProposal.kind == kind, GroupProposal.deezer_id == deezer_id)
        nb_proposed = db.execute(proposed).rowcount
        if not nb_rankings and not nb_proposed:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{kind.capitalize()} not found")
        db.execute(delete(PutAway).where(PutAway.kind == kind, PutAway.target_id == deezer_id))
        db.commit()
        logger.info("%s %s deleted for everyone: %s rankings", kind.capitalize(), deezer_id, nb_rankings)

    @staticmethod
    def _find(db: Session, code: str) -> int:
        user_id = db.scalar(select(AppUser.user_id).where(AppUser.code == code, AppUser.is_guest.is_(False)))
        if user_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This account no longer exists")
        return user_id
