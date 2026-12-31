"""The goal of the day and the days in a row: the rule, then what the duels give to it."""

from datetime import date, timedelta

import pytest
from test_api import API, answer, import_playlist
from test_api import guest as visitor
from test_guest_comes_along import came_along, phone  # noqa: F401  (a fixture)

from app.core.daily import GOAL, own_day, streak_of
from app.models import PlayedDay
from app.services import activity_service

DAY = timedelta(days=1)
TODAY = date(2026, 3, 29)


def streak(*days_ago: int):
    return streak_of([TODAY - n * DAY for n in days_ago], TODAY)


@pytest.mark.parametrize(
    ("days_ago", "days", "longest", "has_rest"),
    [
        ((), 0, 0, False),
        ((0,), 1, 1, True),
        # Today is not over: yesterday is enough.
        ((1, 2, 3), 3, 3, True),
        ((3, 1, 0, 2, 1), 4, 4, True),
        # A day missed is forgiven, and is not counted.
        ((0, 1, 3, 4), 4, 4, False),
        ((2, 3), 2, 2, False),
        # Two in a row are not, nor another one in the same week.
        ((3, 4), 0, 2, False),
        ((0, 3, 4), 1, 2, True),
        ((0, 2, 4), 1, 2, True),
        ((1, 3, 5, 6), 1, 3, True),
        # A week later, it is.
        ((0, 1, 2, 3, 4, 5, 6, 8), 8, 8, True),
        ((0, 2, 3, 4, 5, 6, 7, 9), 8, 8, False),
        ((0, 2, 3, 4, 5, 6, 8), 1, 6, True),
        # What a clock ahead of this one did is not there yet.
        ((-1, 0), 1, 1, True),
    ],
)
def test_the_days_in_a_row(days_ago, days, longest, has_rest):
    found = streak(*days_ago)
    assert (found.days, found.longest, found.has_rest) == (days, longest, has_rest)


def test_the_days_forgiven_are_those_of_the_streak():
    assert streak(0, 2, 3).rests == {TODAY - DAY}
    assert streak(0, 3, 5).rests == frozenset()


def test_the_day_is_that_of_the_clock_of_the_person():
    # From Kiribati to Baker Island, and what waited for the network.
    for said in (TODAY + DAY, TODAY, TODAY - DAY, TODAY - 7 * DAY):
        assert own_day(said, TODAY) == said
    for said in (None, TODAY + 2 * DAY, TODAY - 8 * DAY, date(1970, 1, 1)):
        assert own_day(said, TODAY) == TODAY


def daily(client, auth, day=None) -> dict:
    res = client.get(f"{API}/home/daily", params={"day": day} if day else {}, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def send(client, auth, playlist_id, result="A", **more) -> int:
    body = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": result, **more}
    res = client.post(f"{API}/matchups/result", json=body, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()["comparison_id"]


def undo(client, auth, comparison_id, **params) -> None:
    assert client.delete(f"{API}/matchups/{comparison_id}", params=params, headers=auth).status_code == 200


def test_duels_count_for_the_day_when_they_were_played(client, auth, playlist_id):
    today = activity_service.today()
    yesterday, tomorrow = str(today - DAY), str(today + DAY)
    assert (daily(client, auth)["duels"], daily(client, auth)["goal"]) == (0, GOAL)
    # The same answer sent twice counts once, a skipped one never.
    for _ in range(2):
        send(client, auth, playlist_id, key="a-key-of-mine", day=yesterday)
    send(client, auth, playlist_id, "S", day=yesterday)
    assert (daily(client, auth, yesterday)["duels"], daily(client, auth)["duels"]) == (1, 0)
    # Past midnight, it is taken back from the day it was given to.
    last = send(client, auth, playlist_id, day=yesterday)
    undo(client, auth, last, day=yesterday)
    assert (daily(client, auth, yesterday)["duels"], daily(client, auth)["duels"]) == (1, 0)
    # An app that says nothing.
    last = send(client, auth, playlist_id)
    assert daily(client, auth)["duels"] == 1
    undo(client, auth, last)
    assert daily(client, auth)["duels"] == 0
    send(client, auth, playlist_id, day=tomorrow)
    assert daily(client, auth, tomorrow)["duels"] == 1


def test_the_goal_makes_the_streak_and_undoing_takes_it_back(client, auth, playlist_id):
    today = activity_service.today()
    for n in range(GOAL):
        send(client, auth, playlist_id, day=str(today - DAY))
        assert daily(client, auth)["streak"] == (n == GOAL - 1)
    last = [send(client, auth, playlist_id, day=str(today)) for _ in range(GOAL)][-1]
    now = daily(client, auth)
    assert (now["streak"], now["longest"], now["duels"]) == (2, 2, GOAL)
    assert [day["is_reached"] for day in now["week"]] == [False] * 5 + [True] * 2
    undo(client, auth, last, day=str(today))
    assert (daily(client, auth)["streak"], daily(client, auth)["duels"]) == (1, GOAL - 1)
    # Its ranking goes, the days stay.
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200
    assert daily(client, auth)["duels"] == GOAL - 1


def test_the_days_of_a_guest_go_with_them(client, auth, deezer, playlist_id, phone, session_factory):  # noqa: F811
    theirs = import_playlist(client, phone).json()["playlist"]["playlist_id"]
    answer(client, phone, theirs, 101, 102)
    answer(client, auth, playlist_id, 101, 103)
    assert daily(client, phone)["duels"] == 1
    assert came_along(client, phone) is True
    assert daily(client, auth)["duels"] == 2
    with session_factory() as db:
        assert db.query(PlayedDay).count() == 1


def test_a_guest_has_a_goal_too(client, deezer):
    assert daily(client, visitor(client))["duels"] == 0
