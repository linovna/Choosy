"""What a machine may not do: `app/core/limits.py`."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import deezer_track, sign_up
from fastapi import HTTPException
from sqlalchemy import select, update
from test_api import API, answer, guest, import_playlist
from test_deezer import answers, clock  # noqa: F401  (fixtures)

from app.api.v1.endpoints import playlists
from app.core import limits
from app.core.limits import DAY, HOUR, MINUTE, Limit
from app.models import AppUser, Comparison, Playlist, RateLimit
from app.services import activity_service, deezer_service
from app.services.deezer_service import MAX_REQUESTS, MAX_REQUESTS_FOR_IMPORTS, DeezerGate, DeezerService, ImportDeezer
from app.services.rate_limit_service import KEPT, RateLimitService

EVERY = [value for value in vars(limits).values() if isinstance(value, Limit)]


def refused(db, limit, **who) -> str | None:
    try:
        RateLimitService().count(db, limit, **who)
    except HTTPException as exc:
        assert exc.status_code == 429
        return exc.detail


@pytest.mark.parametrize("limit", EVERY, ids=lambda limit: limit.action)
def test_every_window_is_counted_to_its_end(limit):
    for windows in (limit.person, limit.guest or {}, limit.address):
        assert all(seconds in (MINUTE, HOUR, DAY) and timedelta(seconds=seconds) <= KEPT for seconds in windows)
        # A longer window that allowed no more would make the shorter one useless.
        assert sorted(windows.values()) == [windows[seconds] for seconds in sorted(windows)]
    assert limit.person or limit.address


def test_no_two_limits_share_a_count():
    assert len({limit.action for limit in EVERY}) == len(EVERY)


def test_a_day_is_counted_besides_each_minute(client, auth, session_factory):
    limit = Limit("test", person={MINUTE: 2, DAY: 3})
    with session_factory() as db:
        lea = db.scalar(select(AppUser))
        said = [refused(db, limit, user=lea) for _ in range(4)]
        assert said == [None, None, *["Too many attempts. Try again in a minute"] * 2]

        def later(**ago) -> None:
            db.execute(update(RateLimit).values(started_at=RateLimit.started_at))
            for row in db.scalars(select(RateLimit)):
                row.started_at = datetime.now(UTC) - timedelta(**ago)
            db.commit()

        # What the minute refused did not use up the day.
        later(minutes=2)
        assert [refused(db, limit, user=lea) for _ in range(2)] == [
            None,
            "You have reached the limit for today. Try again tomorrow",
        ]
        # The cleaning, at each new count, leaves alone a day that is not over.
        later(hours=23)
        refused(db, Limit("other", person={MINUTE: 1}), user=lea)
        assert refused(db, limit, user=lea)
        later(hours=25)
        assert refused(db, limit, user=lea) is None


def test_a_guest_has_less_and_an_address_counts_everyone_behind_it(client, auth, deezer, session_factory):
    guest(client)
    limit = Limit("test", person={DAY: 2}, guest={DAY: 1}, address={DAY: 4})
    with session_factory() as db:
        lea = db.scalar(select(AppUser).where(AppUser.is_guest.is_(False)))
        visitor = db.scalar(select(AppUser).where(AppUser.is_guest))
        assert [bool(refused(db, limit, user=lea)) for _ in range(3)] == [False, False, True]
        assert [bool(refused(db, limit, user=visitor)) for _ in range(2)] == [False, True]
        assert [bool(refused(db, limit, address="a")) for _ in range(5)] == [False] * 4 + [True]
        assert "Your network" in refused(db, limit, address="a")
        assert refused(db, limit, address="b") is None


def test_a_class_comes_in_at_once_but_not_a_crowd_of_machines(client):
    codes = [client.post(f"{API}/auth/guest").status_code for _ in range(41)]
    assert codes == [201] * 40 + [429]


def test_a_playlist_with_too_many_songs_for_a_day_changes_nothing(client, auth, deezer, monkeypatch, session_factory):
    limit = Limit("imported-songs", person={DAY: 10}, guest={DAY: 5})
    monkeypatch.setattr(playlists, "IMPORTED_SONGS", limit)
    deezer.tracks = [deezer_track(i) for i in range(1, 7)]
    assert import_playlist(client, auth).status_code == 200
    other = "https://www.deezer.com/playlist/6"
    assert import_playlist(client, auth, ref=other).status_code == 429
    assert import_playlist(client, guest(client), ref=other).status_code == 429
    assert import_playlist(client, auth, ref="https://www.deezer.com/album/7").status_code == 200, "an album is short"
    with session_factory() as db:
        assert len(db.scalars(select(Playlist).where(Playlist.user_id == 1)).all()) == 2


# --- Deezer ---


def test_imports_leave_room_for_the_others(clock):  # noqa: F811
    gate = DeezerGate(clock=clock, sleep=clock.sleep)
    start = clock.now
    for _ in range(MAX_REQUESTS_FOR_IMPORTS):
        gate.enter(room=MAX_REQUESTS_FOR_IMPORTS)
    for _ in range(MAX_REQUESTS - MAX_REQUESTS_FOR_IMPORTS):
        gate.enter()
    assert clock.now == start, "nobody waited"
    gate.enter(room=MAX_REQUESTS_FOR_IMPORTS)
    assert clock.now == start + 5


def test_an_import_waits_only_for_the_room_it_needs(clock):  # noqa: F811
    gate = DeezerGate(clock=clock, sleep=clock.sleep)
    for _ in range(MAX_REQUESTS_FOR_IMPORTS + 2):
        gate.enter()
        clock.now += 0.1
    # Three of them must leave the window: the third left at 100.2.
    gate.enter(room=MAX_REQUESTS_FOR_IMPORTS)
    assert clock.now == pytest.approx(105.2)


def test_the_hour_of_imports_is_shared_and_searches_go_on(answers, monkeypatch, session_factory):  # noqa: F811
    monkeypatch.setattr(deezer_service, "IMPORT_REQUESTS_AN_HOUR", 2)
    answers += [httpx.Response(200, json={"id": i}) for i in range(3)]
    with session_factory() as db:
        for _ in range(2):
            ImportDeezer(db).get_playlist(1)
        with pytest.raises(HTTPException) as caught:
            ImportDeezer(db).get_playlist(1)
        assert caught.value.status_code == 429 and "importing" in caught.value.detail
    assert DeezerService().search_albums("sza", limit=1) == []


# --- duels ---


def test_a_day_of_duels_has_an_end(client, auth, playlist_id, monkeypatch, session_factory):
    monkeypatch.setattr(activity_service, "MOST_DUELS_A_DAY", 2)
    duel = {"playlist_id": playlist_id, "track_b_id": 102, "track_a_id": 101, "result": "A"}
    for _ in range(2):
        answer(client, auth, playlist_id, 101, 102)
    res = client.post(f"{API}/matchups/result", json=duel, headers=auth)
    assert res.status_code == 429 and "2 duels" in res.json()["detail"]
    with session_factory() as db:
        assert len(db.scalars(select(Comparison)).all()) == 2
    # Someone else plays on, and a skipped one is counted apart.
    assert client.post(f"{API}/matchups/result", json={**duel, "result": "S"}, headers=auth).status_code == 200
    assert client.get(f"{API}/friends/activity", headers=sign_up(client, "max")).status_code == 200
