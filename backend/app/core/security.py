import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import get_settings

# bcrypt only reads the first 72 bytes of a password.
_BCRYPT_MAX_BYTES = 72

# Stored instead of a hash for an account nobody can sign in to: not a bcrypt hash, so nothing matches it.
NO_PASSWORD = "!"


def no_password() -> str:
    """For an account that opens another way. By lot, since a session ends when this changes: see `is_current`."""
    return NO_PASSWORD + secrets.token_urlsafe(16)


def _encode(password: str) -> bytes:
    return password.encode("utf-8")[:_BCRYPT_MAX_BYTES]


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(_encode(plain_password), hashed_password.encode("utf-8"))
    except ValueError:
        return False


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(_encode(password), bcrypt.gensalt()).decode("utf-8")


# A session in use gets a new token when its own is older than this.
RENEWED_AFTER = timedelta(days=1)


def _stamp(password_hash: str) -> str:
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def is_current(payload: dict, password_hash: str) -> bool:
    """False for a token given before the last change of password."""
    return hmac.compare_digest(str(payload.get("pwd")), _stamp(password_hash))


def is_old(payload: dict) -> bool:
    """The first tokens did not say when they were given."""
    return datetime.now(UTC).timestamp() - payload.get("iat", 0) > RENEWED_AFTER.total_seconds()


def create_access_token(subject: str, *, password_hash: str, expires_delta: timedelta | None = None) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    expire_at = now + (
        expires_delta if expires_delta is not None else timedelta(minutes=settings.jwt_access_token_expire_minutes)
    )
    payload = {"sub": subject, "pwd": _stamp(password_hash), "iat": now, "exp": expire_at}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        # Not when it was given: the clocks of two servers may differ by a second.
        options = {"verify_iat": False}
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm], options=options)
    except jwt.PyJWTError as exc:
        raise ValueError("Invalid token") from exc
