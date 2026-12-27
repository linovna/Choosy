"""What is done about the people who were reported. The rules are in docs/social-rules.md."""

from __future__ import annotations

import logging

from fastapi import HTTPException, status
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.app_user import AppUser
from app.models.playlist import Playlist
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

    def set_active(self, db: Session, *, code: str, is_active: bool, by: str = "") -> None:
        """Suspended, nobody finds this person nor counts their rankings. All comes back once restored.

        ``by``: the code of the administrator, who would otherwise lock themselves out."""
        # Not `is_admin`, which says yes to every account in test mode.
        if not is_active and code in {by, *get_settings().admin_codes}:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This person runs Choosy")
        user_id = self._find(db, code)
        figures_service.lock_rankings_of(db, user_id)
        user = db.get(AppUser, user_id, populate_existing=True)
        if user is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This account no longer exists")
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

    @staticmethod
    def _find(db: Session, code: str) -> int:
        user_id = db.scalar(select(AppUser.user_id).where(AppUser.code == code, AppUser.is_guest.is_(False)))
        if user_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This account no longer exists")
        return user_id
