"""Signing in with Apple: what its tokens prove, and telling Apple when an account goes. The rules are in
docs/social-rules.md."""

import hashlib
import hmac
import logging
import time
from collections.abc import Sequence
from dataclasses import dataclass

import httpx
import jwt
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.app_user import AppUser
from app.models.apple_account import AppleAccount
from app.schemas.auth import AppleProof

logger = logging.getLogger(__name__)

APPLE = "https://appleid.apple.com"
# While we build, the app runs inside this one. Anyone may sign tokens for it from an app of theirs: in test mode only.
EXPO_GO = "host.exp.Exponent"
# A token proves that its owner was there a moment ago, with their face or their finger. It is sent at once.
FRESH = 10 * 60
CLOCKS_DIFFER = 60
# Apple changes its keys now and then. A key we do not know asks for them again, but not at each invented token.
KEYS_LAST = 24 * 60 * 60
ASKED_AGAIN = 60

_http = httpx.Client(http2=True, timeout=httpx.Timeout(5.0, connect=3.0))
_keys: tuple[float, dict[str, jwt.PyJWK]] = (0, {})


@dataclass(frozen=True)
class Identity:
    sub: str
    # Checked by Apple: theirs, or one that Apple made to hide it and that forwards to them.
    email: str | None
    app: str


def _apps() -> list[str]:
    settings = get_settings()
    return [settings.apple_app, *([EXPO_GO] if settings.test_mode else [])]


def _key(kid: str | None) -> jwt.PyJWK:
    global _keys
    read_at, keys = _keys
    age = time.time() - read_at
    if age > KEYS_LAST or (kid not in keys and age > ASKED_AGAIN):
        try:
            answer = _http.get(f"{APPLE}/auth/keys")
            answer.raise_for_status()
            keys = {key["kid"]: jwt.PyJWK.from_dict(key, "RS256") for key in answer.json()["keys"]}
            _keys = (time.time(), keys)
        except (httpx.HTTPError, ValueError, KeyError, jwt.PyJWTError) as exc:
            logger.warning("Could not read the keys of Apple: %s", type(exc).__name__)
            if kid not in keys:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Apple does not answer. Try again, or use your email",
                ) from exc
    if kid not in keys:
        raise jwt.InvalidKeyError("Not a key of Apple")
    return keys[kid]


def identify(proof: AppleProof) -> Identity:
    """Who Apple says this is, for our app, a moment ago, and in answer to the question that this phone asked."""
    try:
        key = _key(jwt.get_unverified_header(proof.identity_token).get("kid"))
        claims = jwt.decode(
            proof.identity_token,
            key,
            algorithms=["RS256"],
            audience=_apps(),
            issuer=APPLE,
            leeway=CLOCKS_DIFFER,
            options={"require": ["sub", "aud", "iss", "exp", "iat"]},
        )
        if claims["iat"] < time.time() - FRESH:
            raise jwt.ExpiredSignatureError("Too old")
        # The phone gives Apple the hash and us the word: a token seen elsewhere is not enough.
        asked = hashlib.sha256(proof.nonce.encode()).hexdigest()
        if not hmac.compare_digest(str(claims.get("nonce")).encode(), asked.encode()):
            raise jwt.InvalidTokenError("Not the answer to this question")
    except jwt.PyJWTError as exc:
        logger.info("Refused a token of Apple: %s", type(exc).__name__)
        raise HTTPException(
            # Not 401, which would end the session of someone who only confirms something.
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apple could not say who you are. Try again",
        ) from exc
    # As text or not, depending on the version of Apple.
    is_verified = str(claims.get("email_verified")).lower() == "true"
    email = str(claims["email"]).lower() if is_verified and claims.get("email") else None
    return Identity(sub=claims["sub"], email=email, app=claims["aud"])


class AppleService:
    @staticmethod
    def confirms(db: Session, user: AppUser, proof: AppleProof) -> bool:
        """Whether whoever holds the phone is the person of this account, in place of their password."""
        sub = identify(proof).sub
        return db.scalar(select(AppleAccount.user_id).where(AppleAccount.sub == sub)) == user.user_id

    # --- what Apple wants to know when an account is deleted ---

    @staticmethod
    def tokens_of(db: Session, user_id: int) -> list[str]:
        mine = AppleAccount.user_id == user_id, AppleAccount.refresh_token.is_not(None)
        return list(db.scalars(select(AppleAccount.refresh_token).where(*mine)))

    def keep_token(self, db: Session, *, proof: AppleProof) -> None:
        """After the answer to the request. Never raises: without it, Apple is just not told the end of the account."""
        try:
            claims = jwt.decode(proof.identity_token, options={"verify_signature": False})
            account = AppleAccount.sub == claims["sub"], AppleAccount.refresh_token.is_(None)
            if not proof.code or claims["aud"] != get_settings().apple_app:
                return
            if db.scalar(select(AppleAccount.sub).where(*account)) and (token := _exchange(proof.code)):
                db.execute(update(AppleAccount).where(*account).values(refresh_token=token))
                db.commit()
        except Exception:
            logger.exception("Could not keep the token of an Apple account")

    @staticmethod
    def forget(tokens: Sequence[str], code: str | None = None) -> None:
        """Tells Apple that these no longer open anything here, once the account is gone. Never raises."""
        if not get_settings().apple_key:
            logger.info("No Apple key: Apple is not told that an account is gone")
            return
        if not tokens and code:
            tokens = [token] if (token := _exchange(code)) else []
        for token in tokens:
            _ask("revoke", token=token, token_type_hint="refresh_token")


def _exchange(code: str) -> str | None:
    answer = _ask("token", code=code, grant_type="authorization_code")
    return answer.get("refresh_token") if answer else None


def _ask(path: str, **sent: str) -> dict | None:
    """None when Apple refuses, does not answer, or when the server has no key for it."""
    settings = get_settings()
    if not settings.apple_key:
        return None
    now = int(time.time())
    claims = {"iss": settings.apple_team, "sub": settings.apple_app, "aud": APPLE, "iat": now, "exp": now + 300}
    try:
        secret = jwt.encode(claims, settings.apple_key, "ES256", headers={"kid": settings.apple_key_id})
        answer = _http.post(
            f"{APPLE}/auth/{path}", data={"client_id": settings.apple_app, "client_secret": secret, **sent}
        )
        if answer.status_code != httpx.codes.OK:
            logger.warning("Apple refused %s: %s", path, answer.status_code)
            return None
        return answer.json() if answer.content else {}
    except (httpx.HTTPError, ValueError, jwt.PyJWTError) as exc:
        logger.warning("Apple did not answer %s: %s", path, type(exc).__name__)
        return None
