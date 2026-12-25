"""Whether something that others did is worth a notice on a phone: docs/social-rules.md#what-a-phone-is-told."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Literal

DAY = timedelta(days=1)
# What waits for an answer is worth a sound, but not a phone that rings all day.
MOST_A_DAY = 3
# A friend who ranked the same album waits for nothing: it is told alone, seldom, and not for ever to who never looks.
RANKED = "ranked"
RANKED_EVERY = timedelta(days=3)
MOST_IGNORED = 3
# From ten in the evening to nine in the morning, on the clock of the phone.
NIGHT_FROM, NIGHT_TO = 22, 9
# The same news is not told twice, for as long as this is remembered.
REMEMBERED = timedelta(days=60)

# "quietly" takes the place of the notice already there, without a sound.
Way = Literal["aloud", "quietly"]


@dataclass(frozen=True)
class Told:
    key: str
    thread: str
    at: datetime


def way_to_tell(
    key: str, thread: str, told: Sequence[Told], *, now: datetime, last_came: date | None = None
) -> Way | None:
    """None: it waits in the app. ``told``: what this person was told, ``last_came``: the last day they opened it."""
    if any(t.key == key for t in told):
        return None
    today = [t for t in told if now - t.at < DAY]
    if thread == RANKED:
        before = [t.at for t in told if t.thread == RANKED]
        ignored = [at for at in before if last_came is None or at.astimezone(UTC).date() > last_came]
        if today or len(ignored) >= MOST_IGNORED or any(now - at < RANKED_EVERY for at in before):
            return None
        return "aloud"
    threads = {t.thread for t in today}
    if thread in threads:
        return "quietly"
    return "aloud" if len(threads) < MOST_A_DAY else None


def is_night(now: datetime, utc_offset: int | None) -> bool:
    """``utc_offset``: minutes the phone is ahead of UTC. Unknown for an app that never said it."""
    if utc_offset is None:
        return False
    hour = (now.astimezone(UTC) + timedelta(minutes=utc_offset)).hour
    return hour >= NIGHT_FROM or hour < NIGHT_TO
