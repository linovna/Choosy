"""What a page asks of the database: the number of statements, each a trip to Neon, and figures that must stay true."""

import re

import pytest
from conftest import POSTGRES_URL, code_of, deezer_track, sign_up
from sqlalchemy import event, func, select
from test_api import API, answer, import_playlist, undo
from test_profiles import befriend, rate

from app.models import Comparison


def test_the_number_of_duels_is_that_of_the_history(client, auth, deezer, playlist_id, session_factory):
    """It is computed from the tracks: whatever happens to them, it must not drift."""

    def check(expected: int) -> None:
        with session_factory() as db:
            in_history = db.scalar(
                select(func.count()).where(Comparison.playlist_id == playlist_id, Comparison.result != "S")
            )
        shown = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_comparisons"]
        assert shown == in_history == expected

    check(0)
    answer(client, auth, playlist_id, 101, 104, "S")  # not counted
    for a, b, result in ((101, 102, "A+"), (102, 103, "B"), (103, 104, "D")):
        last = answer(client, auth, playlist_id, a, b, result)
    check(3)
    assert undo(client, auth, last) == 200
    check(2)
    assert client.delete(f"{API}/playlists/{playlist_id}/tracks/102", headers=auth).status_code == 200
    check(2)
    everything = deezer.tracks
    for tracks in (everything[2:], everything):  # two tracks go, then come back
        deezer.tracks = tracks
        assert client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth).status_code == 200
        check(2)
    playlist_id = import_playlist(client, auth, overwrite=True).json()["playlist"]["playlist_id"]
    check(0)


@pytest.fixture
def statements(client, session_factory):
    """Sends a request, and tells how many statements it took."""
    sent: list[str] = []
    event.listen(session_factory.kw["bind"], "before_cursor_execute", lambda _c, _cur, sql, *_: sent.append(sql))

    def count(method: str, path: str, headers: dict[str, str]) -> int:
        sent.clear()
        res = client.request(method, API + path, headers=headers)
        assert res.status_code == 200, res.text
        return len(sent)

    return count


def test_pages_take_few_statements(client, auth, deezer, playlist_id, session_factory, statements):
    """The first one reads the account. Without a lazy load for each playlist, friend or track."""
    max_, zoe = sign_up(client, "max"), sign_up(client, "zoe")
    befriend(client, auth, max_)
    befriend(client, zoe, max_)
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    for who in (auth, max_):
        for i in (1, 2, 3):
            copy = import_playlist(client, who, ref=f"https://www.deezer.com/playlist/{i}").json()["playlist"]
            rate(session_factory, copy["playlist_id"], {i: 1000 - i for i in range(1, 9)})

    assert statements("GET", "/playlists", auth) == 2
    for who in (auth, max_):  # the owner, then someone who only looks
        assert statements("GET", f"/playlists/{playlist_id}", who) == 2
        assert statements("GET", f"/playlists/{playlist_id}/tracks", who) == 3
    for a, b in ((101, 102), (103, 104), (101, 103)):
        answer(client, auth, playlist_id, a, b, "A")
    assert statements("GET", f"/playlists/{playlist_id}/history", auth) == 3
    assert statements("GET", "/friends", auth) == statements("GET", "/friends/suggestions", auth) == 2
    assert statements("GET", "/friends/similar", auth) <= 8
    code = code_of("lea")
    assert statements("GET", f"/profiles?code={code}", auth) <= 10
    assert statements("GET", f"/profiles?code={code}", max_) <= 15
    assert statements("GET", "/suggestions", auth) <= 14
    assert statements("GET", "/home/today", auth) <= 22, "the first visit of the day, which chooses the song"
    assert statements("GET", "/final", auth) <= 5
    assert statements("GET", f"/profiles/playlists?code={code}&kind=playlist", max_) <= 4


def test_the_end_of_a_round_takes_as_many_statements_whatever_the_size(client, auth, deezer, statements):
    """Every rating may change then, and those that never played do not: they are still saved in one trip."""
    counts = []
    for size, ref in ((8, 1), (60, 2)):
        deezer.tracks = [deezer_track(i) for i in range(ref * 1000, ref * 1000 + size)]
        copy = import_playlist(client, auth, ref=f"https://www.deezer.com/playlist/{ref}").json()["playlist"]
        for i in range(size // 2):
            # Two songs in a row out of three.
            a, b = ref * 1000 + (3 * i) % size, ref * 1000 + (3 * i + 1) % size
            last = answer(client, auth, copy["playlist_id"], a, b, "A")
        counts.append(statements("DELETE", f"/matchups/{last}", auth))
    assert counts[0] == counts[1] <= 12


def test_an_update_takes_as_many_statements_whatever_changed(client, auth, deezer, playlist_id, statements):
    counts = []
    for first, last in ((200, 210), (300, 340)):  # everything is replaced, by more and more tracks
        deezer.tracks = [deezer_track(i) for i in range(first, last)]
        counts.append(statements("POST", f"/playlists/{playlist_id}/sync", auth))
    assert counts[0] == counts[1]


def assert_no_table_is_read_whole(engine, page, sent) -> None:
    """``sent``: the statements and their values, of which only those that read are looked at."""
    big = r"SCAN (app_user|playlist|playlist_track|comparison|friendship)\b"
    with engine.connect() as db:
        for sql, values in [s for s in sent if s[0].lstrip().startswith(("SELECT", "WITH"))]:
            plan = [row[-1] for row in db.exec_driver_sql(f"EXPLAIN QUERY PLAN {sql}", values)]
            read = [step for step in plan if re.match(big, step)]
            assert not read, f"{page}: {read}\n{sql}"


@pytest.mark.skipif(POSTGRES_URL is not None, reason="reads the plans of SQLite")
def test_no_page_reads_the_rankings_of_everyone(client, auth, deezer, playlist_id, session_factory):
    """However few people the tests have: the plan of each statement tells whether a table is read from end to end.

    What is about everyone is kept on the rankings and on the albums (`figures_service`), or computed now and then.
    """
    max_ = sign_up(client, "max")
    befriend(client, auth, max_)
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    for who in (auth, max_):
        album = import_playlist(client, who, ref="https://www.deezer.com/album/7").json()["playlist"]
        rate(session_factory, album["playlist_id"], {i: 1000 - i for i in range(1, 9)})

    sent = []
    engine = session_factory.kw["bind"]
    event.listen(engine, "before_cursor_execute", lambda _c, _cur, sql, values, *_: sent.append((sql, values)))
    for page in (
        "/suggestions",
        "/home/today",
        "/albums?q=album",
        "/albums/discover",
        "/albums/7",
        "/friends/together?kind=album&deezer_id=7",
        "/friends/together/history?kind=album&deezer_id=7",
        "/playlists",
        f"/playlists/{playlist_id}/tracks",
        f"/matchups/next?playlist_id={playlist_id}",
        "/matchups/mix",
        "/friends",
        "/friends/suggestions",
        "/friends/tastes",
        "/friends/activity",
        "/final/clearest",
        "/skins",
        "/final",
        f"/profiles?code={code_of('max')}",
    ):
        sent.clear()
        res = client.get(API + page, headers=auth)
        assert res.status_code == 200, res.text
        assert_no_table_is_read_whole(engine, page, list(sent))
