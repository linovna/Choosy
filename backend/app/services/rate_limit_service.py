import hashlib
import hmac
import ipaddress
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, delete
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.rate_limit import RateLimit

KEPT = timedelta(days=1)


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

    def hit(self, db: Session, *, key: str, limit: int, seconds: int) -> None:
        """Counts one attempt; refuses it beyond `limit` in a window of `seconds`."""
        now = datetime.now(UTC)
        over = RateLimit.started_at <= now - timedelta(seconds=seconds)
        hits = db.scalar(
            _insert(db)
            .values(key=key, started_at=now, hits=1)
            .on_conflict_do_update(
                index_elements=[RateLimit.key],
                set_={
                    "hits": case((over, 1), else_=RateLimit.hits + 1),
                    "started_at": case((over, now), else_=RateLimit.started_at),
                },
            )
            .returning(RateLimit.hits)
        )
        if hits == 1:
            db.execute(delete(RateLimit).where(RateLimit.started_at < now - KEPT))
        # Before the attempt itself: a failed one counts too, and those sent together do not wait for each other.
        db.commit()
        if hits > limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many attempts. Try again in {'a minute' if seconds <= 60 else 'an hour'}",
                headers={"Retry-After": str(seconds)},
            )
