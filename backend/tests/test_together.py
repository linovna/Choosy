"""The ranking of an album that friends make together."""

import random
from itertools import combinations

import pytest
from conftest import deezer_track, sign_up
from test_albums import ALBUM
from test_api import API, guest, import_playlist
from test_profiles import befriend, hide, show_to
from test_social import my_id

from app.db import session
from app.models import Playlist
from app.services.matchup_service import MatchupService
from app.services.rating_service import Ranking, TrackRating
from app.services.together_service import history_of

ALBUM_ID = 12345
# The same number as the album, on purpose: the kind tells them apart.
LINK, LINK_ID = f"https://www.deezer.com/playlist/{ALBUM_ID}", ALBUM_ID
TRACKS = range(1, 7)


def rank(client, headers, best_first, rounds=3, ref=ALBUM) -> int:
    """Every pair, ``rounds`` times, always answered by the order of ``best_first``."""
    playlist_id = import_playlist(client, headers, ref=ref).json()["playlist"]["playlist_id"]
    # Thousands of duels: without the requests, whose own tests are in test_api.py, they take a third of the time.
    with session.SessionLocal() as db:
        duel = {"user_id": db.get(Playlist, playlist_id).user_id, "playlist_id": playlist_id, "result": "A"}
        for _ in range(rounds):
            for better, worse in combinations(best_first, 2):
                MatchupService().submit_result(db, **duel, track_a_id=better, track_b_id=worse)
    return playlist_id


def together(client, headers, more="", kind="album", deezer_id=ALBUM_ID):
    params = {"kind": kind, "deezer_id": deezer_id}
    res = client.get(f"{API}/friends/together{more}", params=params, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


def names(client, headers, **music) -> list[str]:
    return [p["username"] for p in together(client, headers, **music)["people"]]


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
    assert names(client, zoe) == []
    params = {"kind": "album", "deezer_id": ALBUM_ID}
    assert client.get(f"{API}/friends/together", params=params, headers=guest(client)).status_code == 403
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


# --- a playlist, whose songs change ---


def test_friends_with_other_versions_of_a_playlist(client, pair, deezer):
    """Lea took it with songs 1 to 8. Max has all but one of them, and one of his own; Zoe lacks three."""
    lea, maxime = pair
    zoe = sign_up(client, "zoe")
    befriend(client, lea, zoe)
    versions = {"lea": [*range(1, 9)], "max": [9, *range(1, 8)], "zoe": [*range(1, 6)]}
    for name, who in (("lea", lea), ("max", maxime), ("zoe", zoe)):
        deezer.tracks = [deezer_track(i) for i in versions[name]]
        rank(client, who, versions[name], ref=LINK)
    seen = {"kind": "playlist", "deezer_id": LINK_ID}
    assert names(client, lea, **seen) == ["lea", "max"], "too many songs are missing from that of Zoe"
    ours = together(client, lea, **seen)
    order = [t["track"]["track_id"] for t in ours["tracks"]]
    assert order == [1, 2, 3, 4, 5, 6, 7], "neither the eighth, that Max lacks, nor the ninth, that only he has"
    assert [t["position"] for t in ours["tracks"]] == order
    assert ours["tracks"][0]["matches_played"] == 2 * 3 * 6, "the duels between these songs only"
    history = together(client, lea, "/history", **seen)
    assert history["ratings"].keys() == {str(i) for i in order} and history["duels"][-1] == 2 * 3 * 21
    # Zoe has fewer songs: from hers, Lea and Max lack nothing.
    befriend(client, zoe, maxime)
    assert sorted(names(client, zoe, **seen)) == ["lea", "max", "zoe"]
    assert len(together(client, zoe, **seen)["tracks"]) == 5


def test_a_playlist_seen_without_ranking_it(client, pair):
    lea, maxime = pair
    tom = sign_up(client, "tom")
    for who in pair:
        rank(client, who, [1, 2, 3, 4, 5, 6], ref=LINK)
        befriend(client, tom, who)
    seen = {"kind": "playlist", "deezer_id": LINK_ID}
    assert sorted(names(client, tom, **seen)) == ["lea", "max"]
    # Nor does it change with one that was only imported.
    import_playlist(client, tom, ref=LINK)
    assert sorted(names(client, tom, **seen)) == ["lea", "max"]
    assert len(together(client, tom, **seen)["tracks"]) == 6


def test_a_long_chart_keeps_few_moments():
    rng = random.Random(1)
    duels = [(rng.choice(range(5)), *rng.sample(range(9), 2), 1) for _ in range(1000)]
    history = history_of(duels, Ranking(tracks={t: TrackRating() for t in range(9)}))
    assert len(history.duels) <= 60 and history.duels[-1] == 1000


def test_how_many_people_rank_a_playlist(client, pair):
    """Copies of one playlist of Deezer: the number is the same on each, for its owner and for whoever looks."""
    lea, maxime = pair

    def seen_by(headers, playlist_id) -> int:
        return client.get(f"{API}/playlists/{playlist_id}", headers=headers).json()["nb_people"]

    mine = import_playlist(client, lea, ref=LINK).json()["playlist"]
    assert mine["nb_people"] == 0
    mine = rank(client, lea, TRACKS, ref=LINK)
    assert seen_by(lea, mine) == 1
    theirs = rank(client, maxime, TRACKS, ref=LINK)
    assert seen_by(lea, mine) == seen_by(maxime, mine) == seen_by(maxime, theirs) == 2
    hide(client, maxime, theirs)
    assert seen_by(lea, mine) == 1
    assert client.delete(f"{API}/playlists/{mine}", headers=lea).status_code == 200
    assert seen_by(maxime, theirs) == 0
