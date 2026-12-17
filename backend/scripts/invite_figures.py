"""
What the links to compare bring, by week. Read only. The guests who left without an account are deleted after a month:
before that, the figures of a week only count those who stayed.

    python -m scripts.invite_figures
"""

from collections import Counter
from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models import Invite, InviteAnswer


def monday(moment: datetime) -> date:
    return moment.date() - timedelta(days=moment.weekday())


def main() -> None:
    with SessionLocal() as db:
        links = Counter(monday(created_at) for created_at in db.scalars(select(Invite.created_at)))
        answers = list(db.scalars(select(InviteAnswer)))
        started = Counter(monday(a.started_at) for a in answers)
        answered = Counter(monday(a.started_at) for a in answers if a.answered_at)
        # Only those who came without an account gave a name.
        joined = Counter(monday(a.started_at) for a in answers if a.name and not a.user.is_guest)
    print(f"{'Week of':<12}{'Links':>8}{'Started':>9}{'Answered':>10}{'New accounts':>14}")
    for week in sorted({*links, *started}):
        print(f"{week!s:<12}{links[week]:>8}{started[week]:>9}{answered[week]:>10}{joined[week]:>14}")


if __name__ == "__main__":
    main()
