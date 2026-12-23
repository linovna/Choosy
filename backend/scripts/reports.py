"""
Who was reported, by how many people and why, the most reported first. Then what to do about it.

    python -m scripts.reports                     # read only
    python -m scripts.reports --suspend CODE      # nobody finds this account any more, and it cannot sign in
    python -m scripts.reports --restore CODE
    python -m scripts.reports --dismiss CODE      # nothing wrong: erases the reports

The code is the end of the address of a profile.
"""

import argparse

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models import AppUser, Playlist, Report, TastePerson
from app.services import figures_service


def show(db: Session) -> None:
    reports: dict[int, list[Report]] = {}
    for report in db.scalars(select(Report).order_by(Report.created_at)):
        reports.setdefault(report.reported_id, []).append(report)
    for user_id, about in sorted(reports.items(), key=lambda of: -len(of[1])):
        person = db.get(AppUser, user_id)
        state = "" if person.is_active else ", suspended"
        print(f"\n{person.username} ({person.code}){state}: {len(about)}")
        for report in about:
            print(f"  {report.created_at:%Y-%m-%d}  {report.reason:<14}{report.details or ''}")
    if not reports:
        print("Nobody was reported.")


def suspend(db: Session, user: AppUser, *, is_active: bool) -> None:
    figures_service.lock_rankings_of(db, user.user_id)
    user.is_active = is_active
    figures_service.recount(db, Playlist.user_id == user.user_id)
    # Back on the map of tastes at their next visit, once restored.
    db.execute(delete(TastePerson).where(TastePerson.user_id == user.user_id))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    choice = parser.add_mutually_exclusive_group()
    for action in ("suspend", "restore", "dismiss"):
        choice.add_argument(f"--{action}", metavar="CODE")
    args = parser.parse_args()
    code = args.suspend or args.restore or args.dismiss
    with SessionLocal() as db:
        if not code:
            show(db)
            return
        user = db.scalar(select(AppUser).where(AppUser.code == code))
        if not user:
            parser.error(f"nobody has the code {code}")
        if args.dismiss:
            db.execute(delete(Report).where(Report.reported_id == user.user_id))
        else:
            suspend(db, user, is_active=bool(args.restore))
        db.commit()
        print(f"Done for {user.username}.")


if __name__ == "__main__":
    main()
