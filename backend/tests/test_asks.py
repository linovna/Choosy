"""Asking a friend, inside the app, to rank an album or a playlist: docs/social-rules.md."""

import pytest
from conftest import deezer_track, sign_up
from test_api import API, import_playlist
from test_invites import ALBUM, TRACKS, comparison, join, open_as_guest, ranked, send, token  # noqa: F401
from test_profiles import hide, rate
from test_push import apple, key, remember  # noqa: F401
from test_social import ask as befriend
from test_social import my_id


@pytest.fixture
def max_(client, auth) -> dict[str, str]:
    """A friend of Lea, who ranks nothing."""
    headers = sign_up(client, "max")
    befriend(client, auth, "max")
    befriend(client, headers, "lea")
    return headers


def ask(client, auth, album, friend):
    return client.post(f"{API}/playlists/{album}/asks", json={"user_id": friend}, headers=auth)


def asks(client, auth) -> dict:
    res = client.get(f"{API}/invites/asks", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def received(client, auth) -> list[str]:
    return [f"{a['sender']['username']}: {a['title']}" for a in asks(client, auth)["received"]]


def test_a_friend_is_asked_then_both_compare(client, auth, max_, ranked, apple, session_factory):  # noqa: F811
    remember(client, max_)
    friend = my_id(client, max_)
    assert ask(client, auth, ranked, friend).json() == {
        "received": [],
        "sent": [{"user_id": friend, "playlist_id": ranked}],
    }
    [asked] = asks(client, max_)["received"]
    assert (asked["title"], asked["playlist_id"], asked["is_ready"]) == ("Discovery", None, False)
    assert apple.said == ["lea asks you to rank Discovery"]

    album = client.post(f"{API}/invites/{asked['token']}/start", headers=max_).json()["playlist_id"]
    assert received(client, max_) == ["lea: Discovery"], "it stays until they compare"
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    assert asks(client, max_)["received"][0]["is_ready"]
    assert comparison(client, max_, asked["token"])["compatibility"]["score"] > 0.6
    assert received(client, max_) == []
    [news] = client.get(f"{API}/invites", headers=auth).json()
    assert [p["username"] for p in news["people"]] == ["max"]
    # They ranked it: there is nothing left to ask.
    assert ask(client, auth, ranked, friend).status_code == 409


def test_one_ask_for_an_album_and_a_friend(client, auth, max_, ranked, apple):  # noqa: F811
    remember(client, max_)
    friend = my_id(client, max_)
    ask(client, auth, ranked, friend)
    ask(client, auth, ranked, friend)
    taken = client.delete(f"{API}/playlists/{ranked}/asks/{friend}", headers=auth).json()
    assert taken["sent"] == [] and received(client, max_) == []
    ask(client, auth, ranked, friend)
    assert received(client, max_) == ["lea: Discovery"]
    assert len(apple.said) == 1, "asking again tells nobody"


def test_putting_it_away_is_not_told(client, auth, max_, ranked):  # noqa: F811
    friend = my_id(client, max_)
    before = ask(client, auth, ranked, friend).json()
    [asked] = asks(client, max_)["received"]
    assert client.delete(f"{API}/invites/{asked['token']}/ask", headers=max_).json()["received"] == []
    assert asks(client, auth) == before
    client.delete(f"{API}/playlists/{ranked}/asks/{friend}", headers=auth)
    ask(client, auth, ranked, friend)
    assert received(client, max_) == [], "nor asked again"


def test_only_friends_and_only_what_they_do_not_rank(client, auth, max_, ranked, session_factory):  # noqa: F811
    zoe = sign_up(client, "zoe")
    assert ask(client, auth, ranked, my_id(client, zoe)).status_code == 403
    assert ask(client, zoe, ranked, my_id(client, max_)).status_code == 404
    friend = my_id(client, max_)
    album = import_playlist(client, max_, ref=ALBUM).json()["playlist"]["playlist_id"]
    assert ask(client, max_, album, my_id(client, auth)).status_code == 409, "nothing to compare with yet"
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    assert "max already ranks it" in ask(client, auth, ranked, friend).json()["detail"]
    # A refusal would tell that it exists.
    hide(client, max_, album)
    assert ask(client, auth, ranked, friend).status_code == 200
    assert asks(client, max_)["received"][0]["is_ready"]


def test_a_playlist_is_asked_for_like_an_album(client, auth, max_, playlist_id, session_factory):
    rate(session_factory, playlist_id, {i: 1000 - 100 * i for i in (101, 102, 103, 104)})
    assert ask(client, auth, playlist_id, my_id(client, max_)).status_code == 200
    [asked] = asks(client, max_)["received"]
    assert (asked["kind"], asked["deezer_id"], asked["playlist_id"]) == ("playlist", 12345, None)
    theirs = import_playlist(client, max_).json()["playlist"]["playlist_id"]
    assert asks(client, max_)["received"][0]["playlist_id"] == theirs


def test_an_ask_ends_with_the_friendship(client, auth, max_, ranked):  # noqa: F811
    friend = my_id(client, max_)
    ask(client, auth, ranked, friend)
    client.delete(f"{API}/friends/{my_id(client, auth)}", headers=max_)
    assert received(client, max_) == [] and asks(client, auth)["sent"] == []
    befriend(client, auth, "max")
    befriend(client, max_, "lea")
    assert received(client, max_) == []


def test_an_ask_survives_starting_over_but_not_the_ranking(client, auth, max_, ranked):  # noqa: F811
    ask(client, auth, ranked, my_id(client, max_))
    fresh = import_playlist(client, auth, overwrite=True, ref=ALBUM).json()["playlist"]["playlist_id"]
    assert received(client, max_) == ["lea: Discovery"]
    client.delete(f"{API}/playlists/{fresh}", headers=auth)
    assert received(client, max_) == [] and asks(client, auth)["sent"] == []


def test_a_deleted_account_asks_nothing_any_more(client, auth, max_, ranked):  # noqa: F811
    ask(client, auth, ranked, my_id(client, max_))
    body = {"current_password": "password123"}
    assert client.request("DELETE", f"{API}/users/me", json=body, headers=auth).status_code == 204
    assert received(client, max_) == []


def test_few_asks_wait_at_once(client, auth, max_, deezer, session_factory, apple):  # noqa: F811
    remember(client, max_)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    albums = []
    for n in range(4):
        ref = f"https://www.deezer.com/album/{900 + n}"
        albums.append(import_playlist(client, auth, ref=ref).json()["playlist"]["playlist_id"])
        rate(session_factory, albums[-1], {i: 1000 - 100 * i for i in TRACKS})
    friend = my_id(client, max_)
    assert [ask(client, auth, album, friend).status_code for album in albums] == [200, 200, 200, 409]
    assert apple.said[-1] == "lea asks you for 3 rankings"
    # Put away, it still counts: the sender would find out.
    client.delete(f"{API}/invites/{asks(client, max_)['received'][0]['token']}/ask", headers=max_)
    assert ask(client, auth, albums[3], friend).status_code == 409
    client.delete(f"{API}/playlists/{albums[0]}/asks/{friend}", headers=auth)
    assert ask(client, auth, albums[3], friend).status_code == 200


def test_a_guest_neither_asks_nor_is_asked(client, auth, token, ranked):  # noqa: F811
    guest, _ = open_as_guest(client, token)
    assert client.get(f"{API}/invites/asks", headers=guest).status_code == 403
    assert ask(client, auth, ranked, my_id(client, guest)).status_code == 403
