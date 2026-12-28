"""What people are told on their phones of what others did. What to tell and when: `core/notices.py`."""

import json
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

import httpx
import jwt
from fastapi import BackgroundTasks, Depends
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.language import Language, Said, say
from app.core.notices import RANKED, REMEMBERED, Told, Way, is_night, way_to_tell
from app.db.session import get_db
from app.models.activity import Activity
from app.models.app_user import AppUser
from app.models.device import Device
from app.models.told_notice import ToldNotice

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
    # Kept with their values: each phone has its language.
    title: Said
    text: Said
    # On the site: the app opens the screen that shows the same thing, whatever its version.
    path: str
    # The news, told once.
    key: str
    # Two notices of the same thread are one on the phone: the second takes the place of the first, and says it all.
    thread: str


Tell = Callable[[int, Notice], None]


def tell_nobody(_user_id: int, _notice: Notice) -> None:
    pass


def _and_others(nb: int, one: str, two: str, many: str, *, name: str) -> Said:
    """``nb``: how many people, this one included."""
    return Said(one if nb < 2 else two if nb == 2 else many, name=name, n=nb - 1)


def asked(name: str, *, by: int, nb: int) -> Notice:
    """``nb``: how many requests wait, this one included."""
    return Notice(
        title=_and_others(nb, "{name}", "{name} and 1 other", "{name} and {n} others", name=name),
        text=Said("wants to be your friend") if nb < 2 else Said("want to be your friends"),
        path="/friends",
        key=f"friend-{by}",
        thread="friends",
    )


def asked_to_rank(name: str, *, title: str, token: str, by: int, nb: int) -> Notice:
    """``nb``: how many albums they wait for, this one included."""
    return Notice(
        title=Said("{name}", name=name),
        text=Said("asks you to rank {title}", title=title) if nb < 2 else Said("asks you for {n} rankings", n=nb),
        path=f"/i/{token}" if nb < 2 else "/friends",
        key=f"ask-{token}",
        thread=f"asks-{by}",
    )


def invited_to_join(name: str, *, group: str, code: str, by: int) -> Notice:
    return Notice(
        title=Said("{name}", name=name),
        text=Said("invites you to {group}", group=group),
        path=f"/g/{code}",
        key=f"group-{code}-{by}",
        thread=f"group-{code}",
    )


def answered(name: str, *, title: str, token: str, by: int, nb: int) -> Notice:
    """Without the figure: the app keeps it for the moment it is revealed. ``nb``: how many answers are still to see."""
    return Notice(
        title=_and_others(
            nb, "{name} answered", "{name} and 1 other answered", "{name} and {n} others answered", name=name
        ),
        text=Said("See how much you agree on {title}", title=title),
        path=f"/i/{token}/everyone" + (f"?person={by}" if nb < 2 else ""),
        key=f"answer-{token}-{by}",
        thread=f"answers-{token}",
    )


# One of them for each ranking.
_CURIOUS = (Said("Do you agree?"), Said("How close are you?"), Said("Same favourite as yours?"))


def ranked_too(name: str, *, title: str, by: int, theirs: int, mine: int) -> Notice:
    """A friend finished an album that this person ranks. ``theirs`` and ``mine``: the two rankings."""
    return Notice(
        title=Said("{name} ranked {title} too", name=name, title=title),
        text=_CURIOUS[theirs % len(_CURIOUS)],
        path=f"/playlists/{mine}?with={by}",
        key=f"ranked-{theirs}",
        thread=RANKED,
    )


def get_tell(background: BackgroundTasks, db: Session = Depends(get_db)) -> Tell:
    """Tells someone once the answer to the request is sent: nobody waits for Apple."""
    return lambda user_id, notice: background.add_task(PushService().send, db, user_id=user_id, notice=notice)


class PushService:
    def remember(
        self,
        db: Session,
        *,
        user_id: int,
        token: str,
        is_test: bool,
        utc_offset: int | None = None,
        language: Language | None = None,
    ) -> None:
        device = db.get(Device, token)
        said = (user_id, is_test, utc_offset, language)
        if device and (device.user_id, device.is_test, device.utc_offset, device.language) == said:
            return
        # New, on another clock, in another language, or someone else signed in there.
        db.merge(Device(token=token, user_id=user_id, is_test=is_test, utc_offset=utc_offset, language=language))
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
            now = datetime.now(UTC)
            way = self._way(db, user_id=user_id, notice=notice, now=now) if devices else None
            if not way:
                return
            # They tell what they do, and so read this module first.
            from app.services.waiting_service import nb_waiting

            badge = nb_waiting(db, user=db.get(AppUser, user_id))
            gone = [
                device.token
                for device in devices
                if not self._reaches(device, notice, "quietly" if is_night(now, device.utc_offset) else way, badge)
            ]
            if gone:
                db.execute(delete(Device).where(Device.token.in_(gone)))
                db.commit()
        except Exception:
            logger.exception("Could not tell someone what happened")

    @staticmethod
    def _way(db: Session, *, user_id: int, notice: Notice, now: datetime) -> Way | None:
        """Remembers it when it is to be told."""
        db.execute(delete(ToldNotice).where(ToldNotice.user_id == user_id, ToldNotice.told_at < now - REMEMBERED))
        told = [
            Told(row.key, row.thread, row.told_at if row.told_at.tzinfo else row.told_at.replace(tzinfo=UTC))
            for row in db.scalars(select(ToldNotice).where(ToldNotice.user_id == user_id))
        ]
        last_came = db.scalar(select(func.max(Activity.day)).where(Activity.user_id == user_id))
        way = way_to_tell(notice.key, notice.thread, told, now=now, last_came=last_came)
        if way:
            db.add(ToldNotice(user_id=user_id, key=notice.key, thread=notice.thread, told_at=now))
        db.commit()
        return way

    @staticmethod
    def _reaches(device: Device, notice: Notice, way: Way, badge: int) -> bool:
        """``badge``: the number on the icon of the app. False once the app is no longer on this phone, or may no longer
        say anything there."""
        host = "api.sandbox.push.apple.com" if device.is_test else "api.push.apple.com"
        try:
            answer = _http.post(
                f"https://{host}/3/device/{device.token}",
                headers={
                    "authorization": f"bearer {_signature()}",
                    "apns-topic": get_settings().apple_app,
                    "apns-push-type": "alert",
                    "apns-expiration": str(int(time.time()) + KEPT),
                    "apns-collapse-id": notice.thread[:64],
                },
                content=json.dumps(
                    {
                        "aps": {
                            "badge": badge,
                            "alert": {
                                "title": say(notice.title, device.language),
                                "body": say(notice.text, device.language),
                            },
                            **({"sound": "default"} if way == "aloud" else {"interruption-level": "passive"}),
                        },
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
