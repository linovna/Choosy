import pytest
from conftest import code_of, sign_up
from test_api import API, guest

URL = f"{API}/users/me/deezer-profile"


@pytest.fixture
def library(deezer):
    deezer.library = {
        "albums": [
            {"id": 1, "title": "Old", "nb_tracks": 10, "time_add": 100, "artist": {"name": "Air"}, "cover_medium": "m"},
            {"id": 2, "title": "New", "nb_tracks": 12, "time_add": 200, "artist": {"name": "Justice"}},
            {"id": 3, "title": "A single", "nb_tracks": 1, "time_add": 300},
        ],
        "playlists": [
            {"id": 4, "title": "Hits", "nb_tracks": 50, "creator": {"id": 9, "name": "Deezer"}},
            {"id": 5, "title": "Ski", "nb_tracks": 13, "creator": {"id": 2529, "name": "dadbond"}},
            {"id": 6, "title": "Empty", "nb_tracks": 0, "creator": {"id": 2529, "name": "dadbond"}},
        ],
    }
    return deezer


def me(client, headers) -> dict:
    return client.get(f"{API}/users/me", headers=headers).json()


def test_a_profile_is_read_then_remembered(client, auth, library):
    assert client.get(URL, headers=auth).status_code == 404
    res = client.put(URL, json={"deezer_id": 2529}, headers=auth)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["name"] == "dadbond"
    # The latest first; nothing to rank in a single nor in an empty playlist.
    assert [(a["title"], a["author"]) for a in body["albums"]] == [("New", "Justice"), ("Old", "Air")]
    assert [(p["title"], p["is_followed"]) for p in body["playlists"]] == [("Ski", False), ("Hits", True)]
    assert client.get(URL, headers=auth).json() == body
    assert me(client, auth)["deezer_profile_id"] == 2529
    assert client.get(f"{API}/playlists", headers=auth).json() == []


def test_the_songs_they_love_come_first(client, auth, library):
    library.library["playlists"] += [
        {"id": 7, "title": "Loved tracks", "nb_tracks": 1243, "is_loved_track": True, "creator": {"id": 2529}},
        {"id": 8, "title": "Of a friend", "nb_tracks": 90, "is_loved_track": True, "creator": {"id": 9}},
    ]
    playlists = client.put(URL, json={"deezer_id": 2529}, headers=auth).json()["playlists"]
    assert [(p["title"], p["is_loved"]) for p in playlists] == [
        ("Loved tracks", True),
        ("Ski", False),
        ("Hits", False),
        ("Of a friend", False),
    ]


def test_an_album_that_left_deezer_is_replaced_or_left_out(client, auth, library):
    gone = {"nb_tracks": 9, "available": False}
    library.library["albums"] += [
        {"id": 10, "title": "Moved", "alternative": {"id": 11, "available": True}, **gone},
        {"id": 12, "title": "New, before", "alternative": {"id": 2, "available": True}, **gone},
        {"id": 13, "title": "Lost", **gone},
    ]
    albums = client.put(URL, json={"deezer_id": 2529}, headers=auth).json()["albums"]
    assert [a["deezer_id"] for a in albums] == [2, 1, 11]


def test_a_profile_can_be_forgotten(client, auth, library):
    client.put(URL, json={"deezer_id": 2529}, headers=auth)
    assert client.delete(URL, headers=auth).status_code == 204
    assert me(client, auth)["deezer_profile_id"] is None


def test_a_private_profile_is_explained_and_not_kept(client, auth, library):
    client.put(URL, json={"deezer_id": 2529}, headers=auth)
    library.private = True
    res = client.put(URL, json={"deezer_id": 7}, headers=auth)
    assert res.status_code == 404
    assert "private" in res.json()["detail"]
    assert me(client, auth)["deezer_profile_id"] == 2529


def test_nobody_else_sees_it(client, auth, library):
    client.put(URL, json={"deezer_id": 2529}, headers=auth)
    seen = client.get(f"{API}/profiles", params={"code": code_of("lea")}, headers=sign_up(client, "max"))
    assert seen.status_code == 200
    assert "2529" not in seen.text
    assert "dadbond" not in seen.text


def test_a_guest_can_use_one(client, library):
    assert client.put(URL, json={"deezer_id": 2529}, headers=guest(client)).status_code == 200


def test_a_link_says_what_it_leads_to(client, auth, deezer):
    def opened(link: str):
        return client.post(f"{API}/playlists/link", json={"link": link}, headers=auth)

    assert opened("https://www.deezer.com/fr/profile/2529/albums").json() == {"kind": "profile", "deezer_id": 2529}
    assert opened("https://www.deezer.com/album/12").json() == {"kind": "album", "deezer_id": 12}
    assert opened("hello").status_code == 400
    assert deezer.calls == []


@pytest.mark.parametrize(
    ("is_loved", "chosen", "is_hidden"),
    [(True, None, True), (True, False, False), (False, None, False), (False, True, True)],
)
def test_favourites_start_hidden_unless_chosen(client, auth, deezer, monkeypatch, is_loved, chosen, is_hidden):
    info = {**deezer.get_playlist(5), "is_loved_track": is_loved}
    monkeypatch.setattr(deezer, "get_playlist", lambda _id: info)
    body = {"link": "https://www.deezer.com/playlist/5"} | ({} if chosen is None else {"is_hidden": chosen})
    res = client.post(f"{API}/playlists/import", json=body, headers=auth)
    assert res.json()["playlist"]["is_hidden"] is is_hidden
    # Taken again, it stays as it was.
    again = client.post(f"{API}/playlists/import", json=body | {"overwrite": True}, headers=auth)
    assert again.json()["playlist"]["is_hidden"] is is_hidden


def test_the_favourites_are_told_from_the_other_playlists(client, auth, library):
    library.library["playlists"][1]["is_loved_track"] = True
    playlists = client.put(URL, json={"deezer_id": 2529}, headers=auth).json()["playlists"]
    assert [(p["title"], p["is_loved"]) for p in playlists] == [("Ski", True), ("Hits", False)]
