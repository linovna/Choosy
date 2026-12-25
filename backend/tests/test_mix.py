"""The mix: which ranking the next duel comes from."""

import random
from collections import Counter
from datetime import timedelta

import pytest
from conftest import deezer_track, sign_up
from test_api import API, guest, import_playlist

from app.models import Comparison
from app.services.mix_service import Source, available_kinds, choose_source

DUELS = 30


def started(playlist_id, progress=0.5, idle_days=5.0, **over) -> Source:
    return Source(playlist_id, over.pop("nb_tracks", 12), placement_progress=progress, idle_days=idle_days, **over)


def new(playlist_id, **over) -> Source:
    return Source(playlist_id, 12, is_new=True, **over)


def run(sources, kind="classic", seed=0, duels=DUELS) -> list[int]:
    rng, played = random.Random(seed), []
    for _ in range(duels):
        played.append(choose_source(sources, played, kind, rng).playlist_id)
    return played


def many(sources, kind="classic", runs=100) -> list[list[int]]:
    return [run(sources, kind, seed) for seed in range(runs)]


def test_never_twice_in_a_row():
    for played in many([started(1, 0.99), started(2, 0.1), started(3, 0.1)]):
        assert all(a != b for a, b in zip(played, played[1:], strict=False))


def test_a_single_ranking_still_plays():
    assert set(run([started(1)])) == {1}


def test_a_large_collection_gives_variety_without_scattering():
    """Neither the same three rankings, nor thirty of them with a single duel."""
    sources = [started(i, progress=i / 40, idle_days=i) for i in range(40)]
    counts = [len(set(played)) for played in many(sources)]
    assert 7 <= sum(counts) / len(counts) <= 15
    assert max(max(Counter(played).values()) for played in many(sources)) <= 12


def test_what_is_close_to_a_record_comes_more_often():
    played = Counter(p for r in many([started(1, 0.95), *(started(i, 0.1) for i in range(2, 9))]) for p in r)
    assert played[1] > 1.3 * max(played[i] for i in range(2, 9))


def test_what_was_left_alone_comes_back():
    played = Counter(
        p for r in many([started(1, idle_days=90), *(started(i, idle_days=1) for i in range(2, 9))]) for p in r
    )
    assert played[1] > 1.15 * max(played[i] for i in range(2, 9))


def test_an_artist_seldom_follows_itself():
    albums = [started(i, artist="Daft Punk") for i in range(4)] + [
        started(i, artist=f"Artist {i}") for i in range(4, 8)
    ]
    pairs = [pair for played in many(albums) for pair in zip(played, played[1:], strict=False)]
    assert sum(a < 4 and b < 4 for a, b in pairs) / len(pairs) < 0.17, "a draw among equals gives 21%"


def test_the_classic_mix_opens_few_new_rankings():
    sources = [started(i) for i in range(10)] + [new(i) for i in range(10, 40)]
    opened = [len({p for p in played if p >= 10}) for played in many(sources)]
    assert 1 <= sum(opened) / len(opened) <= 4


def test_with_little_under_way_the_new_ones_complete_the_mix():
    assert all(len(set(played)) >= 4 for played in many([started(1), *(new(i) for i in range(2, 20))]))
    assert all(len(set(played)) >= 4 for played in many([new(i) for i in range(20)]))


def test_each_kind_keeps_to_its_rankings():
    sources = [
        *(started(i, nb_rounds=20, progress=1.0) for i in (1, 2)),
        *(started(i, idle_days=20.0) for i in (3, 4)),
        *(new(i) for i in (5, 6)),
    ]
    assert available_kinds(sources) == ["classic", "records", "forgotten", "new"]
    for kind, expected in (("records", {3, 4}), ("forgotten", {3, 4}), ("new", {5, 6})):
        assert set(run(sources, kind)) == expected
    assert available_kinds(sources[:2]) == ["classic"]
    assert set(run(sources[:2], "new")) == {1, 2}, "a kind without anything falls back on everything"


@pytest.mark.parametrize(
    ("source", "left"),
    [
        (started(1, 0.0), 30),
        (started(1, 0.5), 15),
        (started(1, 1.0, nb_rounds=5), 30),
        (started(1, 1.0, nb_rounds=12), 48),
    ],
)
def test_the_duels_left_are_those_that_the_app_shows(source, left):
    assert source.duels_left == pytest.approx(left)
    assert started(1, 1.0, nb_rounds=20).duels_left is None


# --- in the app ---


@pytest.fixture
def library(client, auth, deezer) -> list[int]:
    ids = []
    for i in range(3):
        deezer.tracks = [deezer_track(100 * (i + 1) + t) for t in range(6)]
        res = import_playlist(client, auth, ref=f"https://www.deezer.com/fr/playlist/{i + 1}")
        ids.append(res.json()["playlist"]["playlist_id"])
    return ids


def next_in_mix(client, auth, kind="classic", **params):
    return client.get(f"{API}/matchups/mix", params={"kind": kind, **params}, headers=auth)


def answer(client, auth, duel, result="A") -> dict:
    body = {
        "playlist_id": duel["playlist_id"],
        "track_a_id": duel["track_a"]["track"]["track_id"],
        "track_b_id": duel["track_b"]["track"]["track_id"],
        "result": result,
    }
    res = client.post(f"{API}/matchups/result", json=body, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def test_a_mix_goes_from_one_ranking_to_another(client, auth, library):
    """Each answer moves the ranking of its two tracks. The next duel, asked for meanwhile, is of another one."""
    duel = next_in_mix(client, auth).json()
    assert duel["kinds"] == ["classic", "new"]
    seen = Counter()
    for _ in range(12):
        ids = {duel[side]["track"]["track_id"] // 100 for side in ("track_a", "track_b")}
        assert ids == {library.index(duel["playlist_id"]) + 1}, "two tracks of one ranking"
        seen[duel["playlist_id"]] += 1
        ahead = next_in_mix(client, auth, after=duel["playlist_id"]).json()
        assert ahead["playlist_id"] != duel["playlist_id"]
        saved = answer(client, auth, duel)
        assert saved["nb_comparisons"] == seen[duel["playlist_id"]], "the figures of the ranking just played"
        duel = ahead
    assert set(seen) == set(library)


def test_a_mix_ready_ahead_never_plays_a_ranking_twice_in_a_row(client, auth, library):
    line = []
    for _ in range(3):
        duel = next_in_mix(client, auth, waiting=line).json()
        ids = [duel[side]["track"]["track_id"] for side in ("track_a", "track_b")]
        assert not line or not line[-1].startswith(f"{duel['playlist_id']}-")
        assert not any(str(i) in pair.split("-")[1:] for i in ids for pair in line)
        line.append("-".join(map(str, [duel["playlist_id"], *ids])))


def test_a_new_ranking_stays_new_for_the_session(client, auth, library, session_factory):
    for _ in range(6):
        answer(client, auth, next_in_mix(client, auth, "new").json())
    assert next_in_mix(client, auth).json()["kinds"] == ["classic", "new"]
    with session_factory() as db:
        for played in db.query(Comparison):
            played.created_at -= timedelta(days=20)
        db.commit()
    assert next_in_mix(client, auth).json()["kinds"] == ["classic", "records", "forgotten"]


def test_only_what_one_ranks(client, auth, library):
    other = sign_up(client, "max")
    assert next_in_mix(client, other).status_code == 409
    assert next_in_mix(client, auth, "unknown").status_code == 422


def test_a_guest_can_play_a_mix_at_once(client, deezer):
    """The tracks of the demo come with the first duel."""
    headers = guest(client)
    duel = next_in_mix(client, headers).json()
    assert answer(client, headers, duel)["nb_comparisons"] == 1
