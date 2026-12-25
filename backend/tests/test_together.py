"""The ranking of an album that friends make together."""

import random

import pytest
from conftest import deezer_track, sign_up
from test_albums import ALBUM
from test_api import API, guest, import_playlist
from test_profiles import befriend, hide, show_to
from test_social import my_id

from app.services.rating_service import Ranking, TrackRating
from app.services.together_service import history_of

ALBUM_ID = 12345
TRACKS = range(1, 7)


def rank(client, headers, best_first, rounds=3) -> int:
    """Every pair, ``rounds`` times, always answered by the order of ``best_first``."""
    playlist_id = import_playlist(client, headers, ref=ALBUM).json()["playlist"]["playlist_id"]
    for _ in range(rounds):
        for i, better in enumerate(best_first):
            for worse in best_first[i + 1 :]:
                body = {"playlist_id": playlist_id, "track_a_id": better, "track_b_id": worse, "result": "A"}
                assert client.post(f"{API}/matchups/result", json=body, headers=headers).status_code == 200
    return playlist_id


def together(client, headers, more=""):
    res = client.get(f"{API}/albums/{ALBUM_ID}/together{more}", headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


def names(client, headers) -> list[str]:
    return [p["username"] for p in together(client, headers)["people"]]


@pytest.fixture
def pair(client, auth, deezer, monkeypatch):
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    maxime = sign_up(client, "max")
    befriend(client, auth, maxime)
    return auth, maxime


def test_all_the_duels_make_one_ranking(client, pair):
    lea, maxime = pair
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    # Alone, there is nothing to put together, and a few duels of a friend say nothing yet.
    assert together(client, lea) == {"people": [], "tracks": []}
    theirs = import_playlist(client, maxime, ref=ALBUM).json()["playlist"]["playlist_id"]
    client.post(
        f"{API}/matchups/result",
        json={"playlist_id": theirs, "track_a_id": 2, "track_b_id": 1, "result": "A"},
        headers=maxime,
    )
    assert names(client, lea) == []

    rank(client, maxime, [2, 1, 3, 4, 6, 5])
    ours = together(client, lea)
    assert [p["username"] for p in ours["people"]] == ["lea", "max"]
    order = [t["track"]["track_id"] for t in ours["tracks"]]
    assert set(order[:2]) == {1, 2} and order[2:4] == [3, 4] and set(order[4:]) == {5, 6}
    assert ours["tracks"][0]["matches_played"] == 30 + (order[0] in (1, 2))
    # The same for both.
    assert [t["elo_rating"] for t in together(client, maxime)["tracks"]] == [t["elo_rating"] for t in ours["tracks"]]


def test_the_chart_ends_on_the_ranking_and_says_neither_when_nor_who(client, pair):
    lea, maxime = pair
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    assert together(client, lea, "/history") == {"duels": [], "ratings": {}}
    rank(client, maxime, [2, 1, 3, 4, 5, 6])
    history = together(client, lea, "/history")
    assert history.keys() == {"duels", "ratings"}
    assert (history["duels"][0], history["duels"][-1]) == (0, 90)
    assert {len(line) for line in history["ratings"].values()} == {len(history["duels"])}
    for row in together(client, lea)["tracks"]:
        assert history["ratings"][str(row["track"]["track_id"])][-1] == pytest.approx(row["elo_rating"], abs=3)


def test_only_what_friends_already_show(client, pair):
    lea, maxime = pair
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    theirs = rank(client, maxime, [2, 1, 3, 4, 5, 6])
    zoe = sign_up(client, "zoe")
    rank(client, zoe, [6, 5, 4, 3, 2, 1])
    assert names(client, lea) == ["lea", "max"]
    assert names(client, zoe) == names(client, guest(client)) == []
    # Two friends are enough, even for someone who does not rank it.
    tom = sign_up(client, "tom")
    befriend(client, tom, maxime)
    assert names(client, tom) == []
    befriend(client, tom, lea)
    assert sorted(names(client, tom)) == ["lea", "max"]
    show_to(client, maxime, "private")
    assert names(client, lea) == []
    show_to(client, maxime, "friends")
    assert names(client, lea) == ["lea", "max"]
    hide(client, maxime, theirs)
    assert names(client, lea) == []


def test_an_answer_to_reveal_waits(client, pair):
    lea, maxime = pair
    mine = rank(client, lea, [1, 2, 3, 4, 5, 6])
    token = client.post(f"{API}/playlists/{mine}/invites", json={"befriends": False}, headers=lea).json()["token"]
    client.post(f"{API}/invites/{token}/start", headers=maxime)
    rank(client, maxime, [2, 1, 3, 4, 5, 6])
    assert client.get(f"{API}/invites/{token}/comparison", headers=maxime).json()["compatibility"]
    assert names(client, lea) == []
    # Seen, it is no longer news.
    who = {"person": my_id(client, maxime)}
    assert client.get(f"{API}/invites/{token}/comparison", params=who, headers=lea).json()["compatibility"]
    assert names(client, lea) == ["lea", "max"]
    assert client.get(f"{API}/invites", headers=lea).json() == []


def test_in_a_shared_playlist_my_chart_has_my_duels_only(client, pair):
    lea, maxime = pair
    playlist_id = rank(client, lea, [1, 2, 3, 4, 5, 6], rounds=1)
    res = client.post(f"{API}/playlists/{playlist_id}/members", json={"user_id": my_id(client, maxime)}, headers=lea)
    assert res.status_code == 200
    body = {"playlist_id": playlist_id, "track_a_id": 6, "track_b_id": 1, "result": "A"}
    client.post(f"{API}/matchups/result", json=body, headers=maxime)
    theirs = client.get(f"{API}/playlists/{playlist_id}/history/mine", headers=maxime).json()
    assert theirs["duels"] == [0, 1] and theirs["ratings"]["6"][-1] > theirs["ratings"]["1"][-1]
    mine = client.get(f"{API}/playlists/{playlist_id}/history/mine", headers=lea).json()
    assert mine["duels"][-1] == 15 and mine["ratings"]["1"][-1] > mine["ratings"]["6"][-1]
    assert client.get(f"{API}/playlists/{playlist_id}/history/mine", headers=sign_up(client, "zoe")).status_code == 404


def test_a_long_chart_keeps_few_moments():
    rng = random.Random(1)
    duels = [(rng.choice(range(5)), *rng.sample(range(9), 2), 1) for _ in range(1000)]
    history = history_of(duels, Ranking(tracks={t: TrackRating() for t in range(9)}))
    assert len(history.duels) <= 60 and history.duels[-1] == 1000
