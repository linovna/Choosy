import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import select
from test_api import API, expire_previews, guest, import_playlist, play
from test_profiles import people, profile, rate  # noqa: F401  (people is a fixture)

from app.core import config
from app.models import Album, Track
from app.services.deezer_service import DeezerService

ALBUM = "https://www.deezer.com/fr/album/12345"
PLAYLIST = "https://www.deezer.com/fr/playlist/12345"


@pytest.fixture
def album(client, auth, deezer) -> dict:
    # The longer list of Deezer does not say which album a track is from.
    deezer.tracks = [{k: v for k, v in deezer_track(i).items() if k != "album"} for i in range(1, 9)]
    res = import_playlist(client, auth, ref=ALBUM)
    assert res.status_code == 200, res.text
    return res.json()["playlist"]


def test_import_an_album(client, auth, album, session_factory):
    assert (album["kind"], album["title"], album["artist"]) == ("album", "Discovery", "Daft Punk")
    assert album["picture_med"] == "https://covers.test/a-med.jpg"
    assert album["picture_big"] == "https://covers.test/a-big.jpg"
    assert (album["nb_tracks"], album["release_date"], album["deezer_id"]) == (8, "2001-03-07", 12345)
    with session_factory() as db:
        tracks = db.scalars(select(Track)).all()
        assert {(t.album, t.cover_url) for t in tracks} == {("Discovery", "https://covers.test/a-big.jpg")}
    play(client, auth, album["playlist_id"])
    assert import_playlist(client, auth, ref=ALBUM).json()["status"] == "exists"


def test_an_album_and_a_playlist_can_have_the_same_number(client, auth, album):
    res = import_playlist(client, auth, ref=PLAYLIST).json()
    assert res["status"] == "imported"
    assert (res["playlist"]["kind"], res["playlist"]["artist"]) == ("playlist", None)
    assert [p["kind"] for p in client.get(f"{API}/playlists", headers=auth).json()] == ["playlist", "album"]


def test_a_track_removed_from_an_album_comes_back_with_an_update(client, auth, album):
    url = f"{API}/playlists/{album['playlist_id']}"
    assert client.delete(f"{url}/tracks/1", headers=auth).json()["nb_tracks"] == 7
    report = client.post(f"{url}/sync", headers=auth).json()
    assert [t["track_id"] for t in report["returned"]] == [1]
    assert report["added"] == report["gone"] == []


def test_previews_of_an_album_and_of_a_playlist_are_renewed_apart(client, auth, deezer, album, session_factory):
    import_playlist(client, auth, ref=PLAYLIST)
    for ref, request in ((ALBUM, "album"), (PLAYLIST, "tracks")):
        expire_previews(session_factory)
        playlist_id = import_playlist(client, auth, ref=ref).json()["playlist"]["playlist_id"]
        deezer.calls.clear()
        play(client, auth, playlist_id)
        assert deezer.calls == [request]


def test_compatibility_on_an_album(client, auth, people, album, session_factory):  # noqa: F811
    ratings = {i: 1000 - 100 * i for i in range(1, 9)}
    rate(session_factory, album["playlist_id"], ratings, doubt=10)
    # The playlist that has the same number is something else.
    other = import_playlist(client, people["max"], ref=PLAYLIST).json()["playlist"]["playlist_id"]
    rate(session_factory, other, ratings, doubt=10)
    assert profile(client, people["max"], "lea")["compatibility"] is None

    same = import_playlist(client, people["max"], ref=ALBUM).json()["playlist"]["playlist_id"]
    rate(session_factory, same, {i: 100 * i for i in range(1, 9)}, doubt=10)
    body = profile(client, people["max"], "lea")
    assert body["compatibility"]["score"] < 0.35
    assert [(p["kind"], p["artist"]) for p in body["albums"]] == [("album", "Daft Punk")]


def test_an_album_is_taken_from_deezer_once_for_everyone(client, auth, deezer, album, session_factory):
    assert deezer.calls == ["album"]
    other = import_playlist(client, sign_up(client, "max"), ref=ALBUM).json()
    assert (other["status"], other["playlist"]["nb_tracks"]) == ("imported", 8)
    assert import_playlist(client, auth, ref=ALBUM, overwrite=True).json()["playlist"]["nb_tracks"] == 8
    assert deezer.calls == ["album"]
    with session_factory() as db:
        [shared] = db.scalars(select(Album)).all()
        assert [t.album_position for t in shared.tracks] == list(range(1, 9))


def test_someone_else_importing_the_same_album_at_the_same_moment(client, auth, deezer, session_factory, monkeypatch):
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    other = sign_up(client, "max")
    fetch = DeezerService.get_album_with_tracks

    def slow(self, album_id):
        answer = fetch(self, album_id)
        monkeypatch.setattr(DeezerService, "get_album_with_tracks", fetch)
        assert import_playlist(client, other, ref=ALBUM).status_code == 200
        return answer

    monkeypatch.setattr(DeezerService, "get_album_with_tracks", slow)
    assert import_playlist(client, auth, ref=ALBUM).json()["playlist"]["nb_tracks"] == 8


def test_an_update_corrects_the_album_for_everyone(client, auth, deezer, album, session_factory):
    play(client, auth, album["playlist_id"])
    deezer.tracks = [deezer_track(i) for i in (9, *range(2, 9))]
    report = client.post(f"{API}/playlists/{album['playlist_id']}/sync", headers=auth).json()
    assert ([t["track_id"] for t in report["added"]], [t["track_id"] for t in report["gone"]]) == ([9], [1])
    assert report["playlist"]["nb_comparisons"] == 1
    with session_factory() as db:
        assert [t.track_id for t in db.get(Album, 12345).tracks] == [9, *range(2, 9)]
        assert db.get(Track, 1).album_id is None
    other = sign_up(client, "max")
    theirs = import_playlist(client, other, ref=ALBUM).json()["playlist"]["playlist_id"]
    ids = {t["track"]["track_id"] for t in client.get(f"{API}/playlists/{theirs}/tracks", headers=other).json()}
    assert ids == set(range(2, 10))


def test_an_album_keeps_its_title_and_outlives_its_rankings(client, auth, album, session_factory):
    url = f"{API}/playlists/{album['playlist_id']}"
    for change in ({"title": "Mine"}, {"cover_url": "https://e-cdns-images.dzcdn.net/a.jpg"}):
        assert client.patch(url, json=change, headers=auth).status_code == 400
    assert client.patch(url, json={"is_hidden": True}, headers=auth).json()["is_hidden"] is True
    assert client.delete(url, headers=auth).status_code == 200
    with session_factory() as db:
        assert db.get(Album, 12345).title == "Discovery"


def test_a_ranked_album_still_knows_the_order_of_its_tracks(client, auth, album, session_factory):
    rate(session_factory, album["playlist_id"], {i: 1000 + i for i in range(1, 9)})
    rows = client.get(f"{API}/playlists/{album['playlist_id']}/tracks", headers=auth).json()
    assert [(t["track"]["track_id"], t["position"]) for t in rows] == [(i, i) for i in range(8, 0, -1)]


@pytest.fixture
def demo_albums(monkeypatch):
    monkeypatch.setenv("DEMO_ALBUM_IDS", "12345,678")
    config.get_settings.cache_clear()
    yield
    monkeypatch.undo()
    config.get_settings.cache_clear()


def test_a_guest_gets_the_albums_first(client, deezer, demo_albums):
    for _ in range(3):
        lists = client.get(f"{API}/playlists", headers=guest(client)).json()
        assert [(p["kind"], p["deezer_id"]) for p in lists] == [("album", 12345), ("album", 678), ("playlist", 777)]
    assert sorted(deezer.calls) == ["album", "album", "playlist"], "asked once for everyone"


@pytest.mark.parametrize("ref", [ALBUM, PLAYLIST])
def test_tracks_follow_the_order_of_deezer_until_duels_tell_them_apart(client, auth, deezer, ref):
    def order() -> list[int]:
        return [t["track"]["track_id"] for t in client.get(f"{url}/tracks", headers=auth).json()]

    deezer.tracks = [deezer_track(i) for i in (7, 3, 9, 1)]
    url = f"{API}/playlists/{import_playlist(client, auth, ref=ref).json()['playlist']['playlist_id']}"
    assert order() == [7, 3, 9, 1]
    deezer.tracks = [deezer_track(i) for i in (1, 5, 9, 7)]
    client.post(f"{url}/sync", headers=auth)
    assert order() == [1, 5, 9, 7]
    duel = {"playlist_id": int(url.rsplit("/", 1)[1]), "track_a_id": 9, "track_b_id": 1, "result": "A"}
    assert client.post(f"{API}/matchups/result", json=duel, headers=auth).status_code == 200
    assert order() == [9, 5, 7, 1]


def test_a_playlist_says_who_made_it_on_deezer(client, auth, deezer):
    playlist = import_playlist(client, auth, ref=PLAYLIST).json()["playlist"]
    assert playlist["creator"] == "Deezer Charts"
    assert import_playlist(client, auth, ref=ALBUM).json()["playlist"]["creator"] is None


def test_all_the_albums_of_an_artist(client, auth, deezer):
    deezer.artists = [
        {"id": 1, "name": "Tanae", "nb_fan": 900},
        {"id": 2, "name": "Tanaë", "nb_fan": 10},
        {"id": 3, "name": "Tanaë", "nb_fan": 20},
        {"id": 4, "name": "Tanaë Trio", "nb_fan": 5000},
    ]
    deezer.released = {
        3: [
            {"id": 30, "title": "Old", "record_type": "album", "release_date": "2001-03-07", "cover_medium": "m"},
            {"id": 31, "title": "A song", "record_type": "single", "release_date": "2026-01-01"},
            {"id": 32, "title": "Short", "record_type": "ep", "release_date": "2025-01-01"},
            {"id": 33, "title": "New", "record_type": "album", "release_date": "2020-05-01"},
            {"id": 34, "title": "No date", "record_type": "album", "release_date": "0000-00-00"},
        ],
        1: [],
    }
    found = client.get(f"{API}/albums/artist", params={"name": "Tanaë"}, headers=auth).json()
    assert [(a["title"], a["release_date"]) for a in found] == [
        ("New", "2020-05-01"),
        ("Old", "2001-03-07"),
        ("No date", None),
        ("Short", "2025-01-01"),
    ]
    assert {a["artist"] for a in found} == {"Tanaë"}
    assert deezer.calls == ["artist Tanaë", "albums of 3"]
    # Written another way, it is still someone; a part of a name is not.
    assert client.get(f"{API}/albums/artist", params={"name": "TANAE"}, headers=auth).json() == []
    assert client.get(f"{API}/albums/artist", params={"name": "Tana"}, headers=auth).json() == []
    assert deezer.calls[2:] == ["artist TANAE", "albums of 1", "artist Tana"]
