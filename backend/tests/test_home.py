from datetime import date, timedelta
from itertools import count

import pytest
from conftest import code_of, deezer_track, sign_up
from sqlalchemy import update
from test_api import API, answer, guest, import_playlist, undo
from test_profiles import befriend, hide, rate, show_to

from app.models import Album
from app.services import home_service
from app.services.division_service import division_of_the_day, divisions
from app.services.rating_service import TrackRating

DAY = date(2026, 12, 27)

# --- the choice of the duel ---


def ranked(*track_ids: int, doubt: float = 50) -> dict[int, TrackRating]:
    """Best first, each clearly above the next one."""
    return {t: TrackRating(1000 - 200 * i, doubt) for i, t in enumerate(track_ids)}


UNSURE = ranked(1, 2, 3, doubt=300)


def test_the_two_camps_are_as_equal_as_possible():
    people = {1: ranked(1, 2, 3), 2: ranked(1, 3, 2), 3: ranked(1, 2, 3), 4: ranked(3, 2, 1)}
    best = division_of_the_day(divisions(7, UNSURE, people), DAY)
    assert best is not None
    assert (best.pair, best.camps) == ((2, 3), ([1, 3], [2, 4]))
    assert best.share == 0.5


def test_it_takes_two_people_who_disagree_for_sure():
    assert divisions(7, UNSURE, {1: ranked(1, 2)}) == []
    assert divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(1, 2)}) == []
    assert divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(2, 1, doubt=300)}) == []
    assert len(divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(2, 1)})) == 1


def test_the_duel_still_teaches_something():
    people = {1: ranked(1, 2), 2: ranked(2, 1)}
    assert divisions(7, UNSURE, people, played={frozenset((2, 1))}) == []
    assert divisions(7, ranked(1, 2), people) == []  # settled in my ranking
    assert divisions(7, ranked(1, doubt=300), people) == []  # I do not have the other one


def test_another_duel_each_day():
    mine = ranked(*range(1, 9), doubt=600)
    found = divisions(7, mine, {1: ranked(*range(1, 9)), 2: ranked(*range(8, 0, -1))})
    today = division_of_the_day(found, DAY)
    assert today == division_of_the_day(found[::-1], DAY)
    assert today.pair != division_of_the_day(found, DAY + timedelta(1), last=today.pair).pair
    assert division_of_the_day([today], DAY, last=today.pair) == today  # alone, it comes back
    assert division_of_the_day([], DAY) is None


# --- the route ---


def home(client, auth) -> dict:
    res = client.get(f"{API}/home/today", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def names(people: list[dict]) -> list[str]:
    return [p["username"] for p in people]


@pytest.fixture
def album(client, deezer, session_factory):
    """Someone ranks an album of six songs, those given first; the others keep their order."""

    def add(who, album_id: int, *first: int, doubt: float = 60, gap: int = 200) -> int:
        songs = [album_id * 100 + i for i in range(1, 7)]
        deezer.tracks = [deezer_track(i) for i in songs]
        res = import_playlist(client, who, ref=f"https://www.deezer.com/album/{album_id}")
        with session_factory() as db:
            db.execute(update(Album).where(Album.album_id == album_id).values(title=f"Album {album_id}"))
            db.commit()
        order = [album_id * 100 + i for i in first]
        order += [i for i in songs if i not in order]
        playlist_id = res.json()["playlist"]["playlist_id"]
        rate(session_factory, playlist_id, {t: 1500 - gap * i for i, t in enumerate(order)}, doubt=doubt)
        return playlist_id

    return add


@pytest.fixture
def friends(client, auth) -> dict[str, dict[str, str]]:
    who = {name: sign_up(client, name) for name in ("max", "zoe")}
    for friend in who.values():
        befriend(client, auth, friend)
    return who


@pytest.fixture
def split(auth, friends, album) -> int:
    """Max and Zoe agree on everything, except on the first two songs. Mine is still unsure."""
    mine = album(auth, 1, doubt=300, gap=20)
    album(friends["max"], 1, 1, 2)
    album(friends["zoe"], 1, 2, 1)
    return mine


def test_a_duel_that_divides_friends(client, auth, split):
    duel = home(client, auth)["duel"]
    assert (duel["playlist_id"], duel["track_a"]["track"]["track_id"], duel["track_b"]["track"]["track_id"]) == (
        split,
        101,
        102,
    )
    assert (names(duel["friends_a"]), names(duel["friends_b"])) == (["max"], ["zoe"])
    assert (duel["share_a"], duel["chosen"], duel["comparison_id"]) == (None, None, None)


def test_the_answer_is_an_ordinary_duel_and_the_part_stays(client, auth, split):
    before = home(client, auth)["duel"]
    # The other way round, as an ordinary duel may ask it.
    comparison_id = answer(client, auth, split, 102, 101, "A+")
    after = home(client, auth)["duel"]
    assert (after["chosen"], after["comparison_id"]) == ("B", comparison_id)
    assert names(after["friends_b"]) == ["zoe"]
    assert after["track_a"]["track"] == before["track_a"]["track"]

    # Another duel since: it can no longer be undone, but it is still told.
    other = answer(client, auth, split, 103, 104)
    assert (home(client, auth)["duel"]["chosen"], home(client, auth)["duel"]["comparison_id"]) == ("B", None)
    assert undo(client, auth, other) == undo(client, auth, comparison_id) == 200
    assert home(client, auth)["duel"]["chosen"] is None


def test_the_day_does_not_change_when_friends_play(client, auth, friends, split, session_factory, monkeypatch):
    today = home(client, auth)
    rate(session_factory, split, {101: 5000, 102: 0}, doubt=10)  # settled by now
    assert home(client, auth)["duel"]["track_a"]["track"] == today["duel"]["track_a"]["track"]
    monkeypatch.setattr(home_service, "today", lambda: DAY + timedelta(400))
    assert home(client, auth)["duel"] is None


@pytest.mark.parametrize("why", ["hidden", "private", "blocked", "friend no more"])
def test_a_ranking_that_i_may_not_see_tells_nothing(client, auth, friends, split, album, why):
    album(friends["zoe"], 2, 1)
    assert home(client, auth)["duel"]
    zoe = friends["zoe"]
    if why == "hidden":
        for playlist in client.get(f"{API}/playlists", headers=zoe).json():
            hide(client, zoe, playlist["playlist_id"])
    elif why == "private":
        show_to(client, zoe, "private")
    elif why == "blocked":
        assert client.post(f"{API}/blocks", json={"code": code_of("lea")}, headers=zoe).status_code < 300
    else:
        me = client.get(f"{API}/users/me", headers=zoe).json()["user_id"]
        assert client.delete(f"{API}/friends/{me}", headers=auth).status_code < 300
    assert home(client, auth) == {"duel": None, "song": None}


def test_an_answer_to_reveal_waits(client, auth, friends, split):
    assert home(client, auth)["duel"]
    link = client.post(f"{API}/playlists/{split}/invites", json={"befriends": False}, headers=auth).json()["token"]
    client.post(f"{API}/invites/{link}/start", headers=friends["zoe"])
    assert client.get(f"{API}/invites/{link}/comparison", headers=friends["zoe"]).status_code == 200
    assert home(client, auth)["duel"] is None
    who = {"person": client.get(f"{API}/users/me", headers=friends["zoe"]).json()["user_id"]}
    assert client.get(f"{API}/invites/{link}/comparison", params=who, headers=auth).status_code == 200
    assert home(client, auth)["duel"]


@pytest.fixture
def crowd(client, album, session_factory, monkeypatch):
    """People without any link with me: half prefer the first song, half the second."""
    monkeypatch.setattr(home_service, "ENOUGH_PEOPLE", 4)
    number = count()

    def add(album_id: int, *sizes: int) -> None:
        for first, size in zip(((1, 2), (2, 1)), sizes, strict=True):
            for _ in range(size):
                album(sign_up(client, f"p{next(number)}"), album_id, *first)

    return add


def test_without_friends_the_duel_divides_everyone(client, deezer, album, crowd):
    me = guest(client)
    mine = album(me, 1, doubt=300, gap=20)
    crowd(1, 1, 2)
    assert home(client, me)["duel"] is None  # too few people
    crowd(1, 1, 0)
    duel = home(client, me)["duel"]
    assert (duel["playlist_id"], duel["share_a"], duel["friends_a"], duel["friends_b"]) == (mine, 0.5, [], [])
    answer(client, me, mine, 101, 102, "B")
    assert (home(client, me)["duel"]["chosen"], home(client, me)["duel"]["share_a"]) == ("B", 0.5)


def test_nearly_everyone_agreeing_is_not_a_division(client, album, crowd):
    me = guest(client)
    album(me, 1, doubt=300, gap=20)
    crowd(1, 4, 1)
    assert home(client, me)["duel"] is None


# --- the song ---


@pytest.fixture
def loved(auth, friends, album, session_factory):
    """Zoe puts one song far above the others of an album that I do not have."""

    def add(album_id: int, song: int, who: str = "zoe") -> int:
        playlist_id = album(friends[who], album_id, song, gap=20)
        rate(session_factory, playlist_id, {album_id * 100 + song: 3000})
        return playlist_id

    return add


def test_a_song_that_a_friend_loves(client, auth, loved):
    theirs = loved(2, 4)
    song = home(client, auth)["song"]
    assert (song["friend"]["username"], song["track"]["track_id"], song["playlist_id"]) == ("zoe", 204, theirs)
    assert (song["kind"], song["deezer_id"], song["title"]) == ("album", 2, "Album 2")


def test_an_ordinary_first_song_is_not_shown(client, auth, friends, album):
    album(friends["zoe"], 2, 1, gap=20)
    assert home(client, auth)["song"] is None


def test_what_i_have_or_put_away_gives_way(client, auth, album, loved):
    loved(2, 4)
    loved(3, 5)
    first = home(client, auth)["song"]["deezer_id"]
    away = {"kind": "album", "target_id": first}
    assert client.post(f"{API}/put-away", json=away, headers=auth).status_code < 300
    second = home(client, auth)["song"]["deezer_id"]
    assert {first, second} == {2, 3}
    album(auth, second)
    assert home(client, auth)["song"] is None


def test_the_closest_friends_first_then_another_each_day(client, auth, friends, album, loved, monkeypatch):
    album(auth, 1, 1, 2, 3)
    album(friends["max"], 1, 6, 5, 4)
    album(friends["zoe"], 1, 1, 2, 3)
    loved(2, 4, "max")
    loved(3, 5, "zoe")
    shown = []
    for i in range(4):
        monkeypatch.setattr(home_service, "today", lambda i=i: DAY + timedelta(i))
        shown.append(home(client, auth)["song"]["friend"]["username"])
    assert shown in (["zoe", "max"] * 2, ["max", "zoe"] * 2)
    monkeypatch.setattr(home_service, "FRIENDS_IN_TURN", 1)
    monkeypatch.setattr(home_service, "today", lambda: DAY + timedelta(9))
    assert home(client, auth)["song"]["friend"]["username"] == "zoe"
