"""What people are told on their phones: only what a person did. The rules are in docs/social-rules.md."""

import json
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass

import httpx
import jwt
from fastapi import BackgroundTasks, Depends
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.device import Device

logger = logging.getLogger(__name__)

# Phones of one person: the oldest are forgotten.
MOST_DEVICES = 10
# Apple refuses a key signed more than an hour ago, and one signed too often.
KEY_LASTS = 40 * 60
# A phone that was off is told later, but not what is a week old.
KEPT = 7 * 24 * 60 * 60

_http = httpx.Client(http2=True, timeout=httpx.Timeout(5.0, connect=3.0))
_signed: tuple[float, str] | None = None


@dataclass(frozen=True)
class Notice:
    title: str
    text: str
    # On the site: the app opens the screen that shows the same thing, whatever its version.
    path: str
    # Two notices with the same key are the same news: the second replaces the first.
    key: str


Tell = Callable[[int, Notice], None]


def tell_nobody(_user_id: int, _notice: Notice) -> None:
    pass


def asked(name: str, *, by: int) -> Notice:
    return Notice(title=name, text="wants to be your friend", path="/friends", key=f"friend-{by}")


def asked_to_rank(name: str, *, title: str, token: str, by: int, nb: int) -> Notice:
    """``nb``: how many albums they wait for, this one included: the second notice takes the place of the first."""
    return Notice(
        title=name,
        text=f"asks you to rank {title}" if nb < 2 else f"asks you to rank {nb} albums",
        path=f"/i/{token}" if nb < 2 else "/friends",
        key=f"asks-{by}",
    )


def answered(name: str, *, title: str, token: str, by: int) -> Notice:
    """Without the figure: the app keeps it for the moment it is revealed."""
    return Notice(
        title=f"{name} answered",
        text=f"See how much you agree on {title}",
        path=f"/i/{token}/everyone?person={by}",
        key=f"answer-{token}-{by}",
    )


def get_tell(background: BackgroundTasks, db: Session = Depends(get_db)) -> Tell:
    """Tells someone once the answer to the request is sent: nobody waits for Apple."""
    return lambda user_id, notice: background.add_task(PushService().send, db, user_id=user_id, notice=notice)


class PushService:
    def remember(self, db: Session, *, user_id: int, token: str, is_test: bool) -> None:
        device = db.get(Device, token)
        if device and (device.user_id, device.is_test) == (user_id, is_test):
            return
        # Someone else signed in on this phone.
        db.merge(Device(token=token, user_id=user_id, is_test=is_test))
        db.flush()
        newest = select(Device.token).where(Device.user_id == user_id).order_by(Device.created_at.desc(), Device.token)
        db.execute(delete(Device).where(Device.user_id == user_id, Device.token.not_in(newest.limit(MOST_DEVICES))))
        db.commit()

    def forget(self, db: Session, *, user_id: int, token: str) -> None:
        db.execute(delete(Device).where(Device.token == token, Device.user_id == user_id))
        db.commit()

    def send(self, db: Session, *, user_id: int, notice: Notice) -> None:
        """Never raises: what was done is done, whether or not it could be told."""
        if not get_settings().apple_key:
            return
        try:
            devices = db.scalars(select(Device).join(AppUser).where(Device.user_id == user_id, AppUser.is_active)).all()
            gone = [device.token for device in devices if not self._reaches(device, notice)]
            if gone:
                db.execute(delete(Device).where(Device.token.in_(gone)))
                db.commit()
        except Exception:
            logger.exception("Could not tell someone what happened")

    @staticmethod
    def _reaches(device: Device, notice: Notice) -> bool:
        """False once the app is no longer on this phone, or may no longer say anything there."""
        host = "api.sandbox.push.apple.com" if device.is_test else "api.push.apple.com"
        try:
            answer = _http.post(
                f"https://{host}/3/device/{device.token}",
                headers={
                    "authorization": f"bearer {_signature()}",
                    "apns-topic": get_settings().apple_app,
                    "apns-push-type": "alert",
                    "apns-expiration": str(int(time.time()) + KEPT),
                    "apns-collapse-id": notice.key[:64],
                },
                content=json.dumps(
                    {
                        "aps": {"alert": {"title": notice.title, "body": notice.text}, "sound": "default"},
                        # Where the library of the app looks for what comes with a notice.
                        "body": {"path": notice.path},
                    }
                ),
            )
        except httpx.HTTPError as exc:
            logger.warning("Apple did not answer: %s", type(exc).__name__)
            return True
        if answer.status_code == httpx.codes.OK:
            return True
        reason = answer.json().get("reason") if answer.content else None
        if answer.status_code == httpx.codes.GONE or reason in ("BadDeviceToken", "DeviceTokenNotForTopic"):
            return False
        logger.warning("Apple refused a notice: %s %s", answer.status_code, reason)
        return True


def _signature() -> str:
    global _signed
    now = time.time()
    if not _signed or _signed[0] < now - KEY_LASTS:
        settings = get_settings()
        claims = {"iss": settings.apple_team, "iat": int(now)}
        _signed = (now, jwt.encode(claims, settings.apple_key, "ES256", headers={"kid": settings.apple_key_id}))
    return _signed[1]
