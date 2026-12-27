"""What is worth a notice, and how it comes: docs/social-rules.md."""

from datetime import UTC, date, datetime, timedelta

import pytest

from app.core.notices import MOST_IGNORED, RANKED, Told, is_night, way_to_tell

NOW = datetime(2026, 12, 26, 18, 0, tzinfo=UTC)
YESTERDAY = NOW - timedelta(days=1)


def told(*rows: tuple[str, str, float]) -> list[Told]:
    """Key, thread, how many hours ago."""
    return [Told(key, thread, NOW - timedelta(hours=hours)) for key, thread, hours in rows]


def way(key: str, thread: str, *rows: tuple[str, str, float], came: date | None = None):
    return way_to_tell(key, thread, told(*rows), now=NOW, last_came=came or NOW.date())


def test_the_same_news_is_told_once():
    assert way("friend-1", "friends") == "aloud"
    assert way("friend-1", "friends", ("friend-1", "friends", 24 * 40)) is None


def test_more_of_the_same_takes_its_place_without_a_sound():
    assert way("friend-2", "friends", ("friend-1", "friends", 2)) == "quietly"
    assert way("friend-2", "friends", ("friend-1", "friends", 25)) == "aloud"


def test_a_phone_rings_three_times_a_day_at_most():
    rows = [("friend-1", "friends", 20), ("ask-a", "asks-1", 10), ("answer-b-1", "answers-b", 1)]
    assert way("answer-c-1", "answers-c", *rows[1:]) == "aloud"
    assert way("answer-c-1", "answers-c", *rows) is None
    # Not more, but what is there stays true.
    assert way("answer-b-2", "answers-b", *rows) == "quietly"


def test_a_friend_who_ranked_the_same_album_is_told_alone_and_seldom():
    assert way("ranked-1", RANKED) == "aloud"
    assert way("ranked-1", RANKED, ("friend-1", "friends", 5)) is None
    assert way("ranked-2", RANKED, ("ranked-1", RANKED, 60)) is None
    assert way("ranked-2", RANKED, ("ranked-1", RANKED, 73)) == "aloud"


def test_it_stops_when_nobody_comes_to_look():
    rows = [(f"ranked-{n}", RANKED, 24.0 * 4 * n) for n in range(1, MOST_IGNORED + 1)]
    came = (NOW - timedelta(days=30)).date()
    assert way("ranked-9", RANKED, *rows[1:], came=came) == "aloud"
    assert way("ranked-9", RANKED, *rows, came=came) is None
    assert way("ranked-9", RANKED, *rows, came=YESTERDAY.date()) == "aloud"
    # What waits for an answer is still told.
    assert way("friend-1", "friends", *rows, came=came) == "aloud"


@pytest.mark.parametrize(
    ("hour", "offset", "night"),
    [(21, 0, False), (22, 0, True), (8, 0, True), (9, 0, False), (21, 60, True), (13, -330, True), (15, -330, False)],
)
def test_the_night_is_that_of_the_phone(hour, offset, night):
    assert is_night(NOW.replace(hour=hour), offset) is night


def test_an_app_that_does_not_say_its_time_has_no_night():
    assert is_night(NOW.replace(hour=3), None) is False
