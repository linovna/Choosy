import hashlib
import hmac
import ipaddress
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, delete
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.language import Said
from app.core.limits import DAY, HOUR, MINUTE, Limit
from app.models.app_user import AppUser
from app.models.rate_limit import RateLimit

# The longest window: a count erased before its end would start again.
KEPT = timedelta(seconds=DAY)


def visitor_key(address: str) -> str:
    """Says whether two requests come from the same place, without keeping the address."""
    try:
        ip = ipaddress.ip_address(address)
        if ip.version == 6:  # one home or one server has a whole /64
            address = str(ipaddress.ip_network((ip, 64), strict=False))
    except ValueError:
        pass
    return hmac.new(get_settings().jwt_secret_key.encode(), address.encode(), hashlib.sha256).hexdigest()[:32]


def _insert(db: Session) -> sqlite.Insert | postgresql.Insert:
    dialect = sqlite if db.get_bind().dialect.name == "sqlite" else postgresql
    return dialect.insert(RateLimit)


class RateLimitService:
    def is_due(self, db: Session, *, key: str, seconds: int) -> bool:
        """True once per `seconds`, for one caller among all the copies of the API."""
        now = datetime.now(UTC)
        due = db.scalar(
            _insert(db)
            .values(key=key, started_at=now, hits=1)
            .on_conflict_do_update(
                index_elements=[RateLimit.key],
                set_={"started_at": now},
                where=RateLimit.started_at <= now - timedelta(seconds=seconds),
            )
            .returning(RateLimit.key)
        )
        db.commit()
        return due is not None

    def count(
        self, db: Session, limit: Limit, *, user: AppUser | None = None, address: str = "", times: int = 1
    ) -> None:
        """Counts what this person does, with all those behind their address (a `visitor_key`), and refuses the rest."""
        counted = []
        if user is not None:
            windows = limit.guest if user.is_guest and limit.guest is not None else limit.person
            counted += [(f"user:{user.user_id}", windows, _refusal)]
        if address:
            counted += [(address, limit.address, _refusal_of_address)]
        for who, windows, refusal in counted:
            # The shortest first: what it refuses does not use up the day.
            for seconds, most in sorted(windows.items()):
                key = f"{limit.action}:{seconds}:{who}"
                self.hit(db, key=key, limit=most, seconds=seconds, refusal=refusal(seconds), times=times)

    def hit(self, db: Session, *, key: str, limit: int, seconds: int, refusal: str, times: int = 1) -> None:
        """Counts one attempt, or several; refuses it beyond `limit` in a window of `seconds`."""
        now = datetime.now(UTC)
        over = RateLimit.started_at <= now - timedelta(seconds=seconds)
        hits = db.scalar(
            _insert(db)
            .values(key=key, started_at=now, hits=times)
            .on_conflict_do_update(
                index_elements=[RateLimit.key],
                set_={
                    "hits": case((over, times), else_=RateLimit.hits + times),
                    "started_at": case((over, now), else_=RateLimit.started_at),
                },
            )
            .returning(RateLimit.hits)
        )
        # Before the attempt itself: a failed one counts too, and those sent together do not wait for each other.
        db.commit()
        if hits == times:
            db.execute(delete(RateLimit).where(RateLimit.started_at < now - KEPT))
            db.commit()
        if hits > limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=refusal, headers={"Retry-After": str(seconds)}
            )


def _refusal(seconds: int) -> Said:
    return {
        MINUTE: Said("Too many attempts. Try again in a minute"),
        HOUR: Said("Too many attempts. Try again in an hour"),
        DAY: Said("You have reached the limit for today. Try again tomorrow"),
    }[seconds]


def _refusal_of_address(seconds: int) -> Said:
    """Whoever reads it may have done nothing: others share their address."""
    return {
        MINUTE: Said("Too many attempts from your network. Try again in a minute"),
        HOUR: Said("Too many attempts from your network. Try again in an hour"),
        DAY: Said("Your network has reached the limit for today. Try again tomorrow"),
    }[seconds]
