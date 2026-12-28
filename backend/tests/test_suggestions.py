from datetime import date

import pytest
from conftest import deezer_track
from test_api import API, answer, guest, import_playlist, undo
from test_profiles import hide, people, rate, show_to  # noqa: F401  (people is a fixture)

from app.models import Album
from app.services import suggestion_service
from app.services.suggestion_service import Taste, artist_of_the_day, same_album, score_album

# --- the score ---


def test_friends_weigh_more_than_an_artist_then_than_people_with_the_same_albums():
    taste = Taste(albums={1, 2}, artists={"sza": 2}, neighbours=[{1, 2, 7}, {1, 7, 8}, {9}])
    friend = score_album(5, "x", taste, nb_friends=1)
    artist = score_album(6, "sza", taste)
    close, less_close, unknown = (score_album(i, "x", taste) for i in (7, 8, 9))
    assert [s.reason for s in (friend, artist, close, unknown)] == ["friends", "artist", "taste", None]
    assert friend.total > artist.total > close.total > less_close.total > unknown.total
    assert taste.closest_to(7) == 1  # both of them rank it
    # Two reasons are better than one, and a popular album only goes before another without any.
    assert score_album(7, "sza", taste, nb_friends=1).total > friend.total
    assert unknown.total < score_album(9, "x", taste, nb_people=1000).total < less_close.total + 0.5


def test_an_album_does_not_recommend_itself():
    assert score_album(1, "x", Taste(albums={1}, neighbours=[{1, 2}])).reason is None


def test_editions_of_one_album_are_the_same():
    assert same_album("Blonde (Deluxe)", "Frank Ocean") == same_album("blonde", "frank océan")
    assert same_album("La fête est finie - EPILOGUE", "Orelsan") == same_album("La fête est finie", "Orelsan")
    assert same_album("(What's the Story) Morning Glory?", "Oasis")[0]


def test_the_favourite_artists_take_turns():
    artists = {"a": 5.0, "b": 4.0, "c": 3.0, "d": 1.0, "various artists": 9.0}
    assert {artist_of_the_day(artists, date(2026, 12, day)) for day in range(1, 8)} == {"a", "b", "c"}
    assert artist_of_the_day({}, date(2026, 12, 1)) is None


# --- the routes ---


def suggestions(client, auth) -> dict:
    res = client.get(f"{API}/suggestions", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


@pytest.fixture
def add_album(client, deezer, session_factory):
    """Imports an album with a name of its own, and ranks it."""

    def add(who, album_id: int, artist: str = "Someone", *, ranked: bool = True) -> int:
        first = album_id * 100
        deezer.tracks = [deezer_track(i) for i in range(first, first + 4)]
        res = import_playlist(client, who, ref=f"https://www.deezer.com/album/{album_id}")
        playlist_id = res.json()["playlist"]["playlist_id"]
        with session_factory() as db:
            album = db.get(Album, album_id)
            album.title, album.artist = f"Album {album_id}", artist
            db.commit()
        if ranked:
            rate(session_factory, playlist_id, {i: 1000 - i % 100 for i in range(first, first + 4)})
        return playlist_id

    return add


def test_new_albums_come_with_their_reason(client, people, add_album):  # noqa: F811
    lea, max_, tom = people["lea"], people["max"], people["tom"]
    add_album(lea, 1, "SZA")
    add_album(max_, 2)
    for album_id, artist in ((1, "SZA"), (3, "SZA"), (4, "Other")):
        add_album(tom, album_id, artist)
    found = {a["album_id"]: a for a in suggestions(client, lea)["albums"]}
    assert list(found) == [3, 2, 4]  # the artist and the taste together, then a friend
    assert [found[i]["reason"]["kind"] for i in (3, 2, 4)] == ["artist", "friends", "taste"]
    assert [f["username"] for f in found[2]["reason"]["friends"]] == ["max"]
    assert (found[4]["reason"]["title"], found[4]["reason"]["friends"]) == ("Album 1", [])


def test_hidden_rankings_do_not_show(client, people, add_album):  # noqa: F811
    lea, max_, tom = people["lea"], people["max"], people["tom"]
    add_album(lea, 1)
    hide(client, max_, add_album(max_, 2))
    add_album(tom, 1)
    add_album(tom, 3)
    assert [a["album_id"] for a in suggestions(client, lea)["albums"]] == [3]
    show_to(client, tom, "private")
    assert suggestions(client, lea)["albums"] == []


def test_untouched_albums_are_sorted(client, people, add_album):  # noqa: F811
    lea, max_ = people["lea"], people["max"]
    add_album(lea, 1, "SZA")
    friend, artist, other = (add_album(lea, i, name, ranked=False) for i, name in ((2, "X"), (3, "SZA"), (4, "Y")))
    add_album(max_, 2, "X")
    body = suggestions(client, lea)
    assert [s["playlist_id"] for s in body["to_start"]] == [friend, artist, other]
    assert [s["reason"] and s["reason"]["kind"] for s in body["to_start"]] == ["friends", "artist", None]
    assert body["albums"] == []


def test_more_from_an_artist_asks_deezer_once(client, auth, deezer, add_album):
    suggestion_service._albums_of.clear()
    url = f"{API}/suggestions/artist"
    assert client.get(url, headers=auth).json() is None
    assert deezer.calls == []

    add_album(auth, 1, "SZA")
    one = {"nb_tracks": 10, "record_type": "album", "artist": {"name": "SZA"}, "cover_medium": "m", "cover_big": "b"}
    deezer.found = [
        {**one, "id": 5, "title": "Ctrl"},
        {**one, "id": 6, "title": "Ctrl (Deluxe)"},
        {**one, "id": 7, "title": "Album 1 (Deluxe)"},
        {**one, "id": 8, "title": "Single", "record_type": "single"},
        {**one, "id": 9, "title": "Other", "artist": {"name": "SZA Tribute"}},
    ]
    deezer.calls.clear()
    for _ in range(2):
        body = client.get(url, headers=auth).json()
        assert (body["artist"], [a["title"] for a in body["albums"]]) == ("SZA", ["Ctrl"])
    assert deezer.calls == ["search SZA"]


def test_more_from_an_artist_says_which_friends_rank_it(client, people, deezer, add_album):  # noqa: F811
    suggestion_service._albums_of.clear()
    add_album(people["lea"], 1, "SZA")
    theirs = add_album(people["max"], 5, "SZA")
    add_album(people["tom"], 5, "SZA")
    deezer.found = [
        {"id": i, "title": f"Album {i}", "nb_tracks": 10, "record_type": "album", "artist": {"name": "SZA"}}
        for i in (5, 6)
    ]

    def reasons():
        body = client.get(f"{API}/suggestions/artist", headers=people["lea"]).json()
        return [
            (a["nb_friends"], a["reason"] and [f["username"] for f in a["reason"]["friends"]]) for a in body["albums"]
        ]

    assert reasons() == [(1, ["max"]), (0, None)]
    hide(client, people["max"], theirs)
    assert reasons() == [(0, None), (0, None)]


def test_a_guest_gets_suggestions_too(client, deezer, people, add_album):  # noqa: F811
    add_album(people["tom"], 1)
    albums = suggestions(client, guest(client))["albums"]
    assert [(a["album_id"], a["reason"]) for a in albums] == [(1, None)]


def test_the_last_duel_is_dated(client, auth, playlist_id):
    def last():
        return client.get(f"{API}/playlists", headers=auth).json()[0]["last_duel_at"]

    assert last() is None
    played = answer(client, auth, playlist_id, 101, 102, "A")
    assert last() is not None
    undo(client, auth, played)
    assert last() is None
