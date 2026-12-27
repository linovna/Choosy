"""How much waits for someone: the red number on the icon of the app, the same as those inside it (`useWaiting`)."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.app_user import AppUser
from app.models.friendship import Friendship
from app.services.ask_service import AskService
from app.services.invite_service import InviteService


def nb_waiting(db: Session, *, user: AppUser) -> int:
    """People who want to be friends, albums that friends ask for, and answers still to see."""
    requests = db.scalar(
        select(func.count())
        .select_from(Friendship)
        .where(
            or_(Friendship.user_low_id == user.user_id, Friendship.user_high_id == user.user_id),
            Friendship.requested_by_id != user.user_id,
            Friendship.accepted_at.is_(None),
        )
    )
    asks = AskService().list_asks(db, user=user).received
    return requests + len(asks) + sum(len(about.people) for about in InviteService().news(db, user=user))
