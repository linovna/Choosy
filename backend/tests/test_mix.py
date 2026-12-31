"""The mix: which ranking the next duel comes from."""

import random
from collections import Counter
from datetime import date, timedelta

import pytest
from conftest import deezer_track, sign_up
from test_api import API, guest, import_playlist
from test_api import answer as play

from app.models import Comparison
from app.services.mix_service import Source, available_kinds, choose_source, music_of, patience_of

DUELS = 30


def started(playlist_id, progress=0.5, idle_days=5.0, **over) -> Source:
    source = {"nb_tracks": 12, "nb_duels": 20, "record_progress": progress, "idle_days": idle_days, **over}
    return Source(playlist_id, **source)


def new(playlist_id, **over) -> Source:
    return Source(playlist_id, 12, **over)


def ids(sources, kind) -> list[int]:
    return [s.playlist_id for s in music_of(sources, kind)]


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


def test_the_classic_mix_prefers_what_was_played_lately():
    played = Counter(
        p for r in many([started(1, idle_days=1), *(started(i, idle_days=60) for i in range(2, 9))]) for p in r
    )
    assert played[1] > 1.3 * max(played[i] for i in range(2, 9))


def test_the_others_keep_the_accent_on_the_first_of_their_kind():
    near = [started(1, 0.99), *(started(i, 0.5) for i in range(2, 9))]
    left = [started(1, idle_days=200), *(started(i, idle_days=16) for i in range(2, 9))]
    for kind, sources in (("records", near), ("forgotten", left)):
        assert len(music_of(sources, kind)) == 8
        played = Counter(p for r in many(sources, kind) for p in r)
        assert played[1] > 1.3 * max(played[i] for i in range(2, 9))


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
        *(started(i, 0.9) for i in (3, 4)),
        *(started(i, 0.1, nb_tracks=40, idle_days=40.0) for i in (5, 6)),
        *(new(i) for i in (7, 8)),
    ]
    assert available_kinds(sources) == ["classic", "records", "forgotten", "new"]
    for kind, expected in (("records", {3, 4}), ("forgotten", {5, 6}), ("new", {7, 8})):
        assert set(run(sources, kind)) == expected
    assert available_kinds(sources[:2]) == ["classic"]
    assert set(run(sources[:2], "new")) == {1, 2}, "a kind without anything falls back on everything"
    assert available_kinds(sources[-2:]) == ["classic"], "nothing but new music is not two mixes"


def test_a_mix_of_records_goes_on_with_the_next_ones_once_they_are_won():
    far = [started(i, i / 10, nb_tracks=40) for i in range(2, 5)]
    sources = [started(1, 0.95), *far, started(5, 1.0, nb_rounds=20)]
    assert "records" not in available_kinds(sources)
    assert set(run(sources, "records")) == {1, 2, 3, 4}


def test_a_record_that_one_mix_may_win_is_close():
    assert ids([started(i, 0.5) for i in (1, 2)], "records") == [1, 2]
    assert ids([started(i, 0.5, nb_tracks=100) for i in (1, 2)], "records") == []


def test_what_is_new_depends_on_the_size_of_the_ranking():
    """Ten duels are little for a long playlist, and enough to know a short album."""
    long, short = started(1, 0.05, nb_tracks=200, nb_duels=10), started(2, nb_tracks=8, nb_duels=10)
    assert ids([long, short, new(3)], "new") == [3, 1]
    assert ids([long, short, new(3, added_days=100), new(4, added_days=0)], "new")[0] == 4, "the last one added first"


def test_what_is_forgotten_depends_on_how_often_one_comes():
    def every(days, idle_days):
        patience = patience_of([date(2026, 1, 1) + timedelta(days=days * i) for i in range(10)])
        return ids([started(i, idle_days=idle_days, patience=patience) for i in (1, 2)], "forgotten")

    assert every(1, idle_days=8) == [1, 2]
    assert every(15, idle_days=8) == every(15, idle_days=30) == []
    assert every(15, idle_days=60) == [1, 2]
    barely = started(3, idle_days=300, nb_duels=1)
    assert ids([barely, *(started(i, idle_days=40) for i in (1, 2))], "forgotten") == [1, 2]
    assert ids([started(i, idle_days=1, patience=patience_of([date(2026, 1, 1)])) for i in (1, 2)], "forgotten") == []


def test_a_long_break_does_not_change_the_rhythm():
    days = [date(2026, 1, 1) + timedelta(days=2 * i) for i in range(6)]
    assert patience_of([*days, date(2026, 6, 1)]) == patience_of(days) == 6


def test_nothing_is_the_star_of_two_opposite_mixes():
    sources = [
        started(i, nb_duels=duels, idle_days=idle)
        for i, (duels, idle) in enumerate((duels, idle) for duels in range(1, 13) for idle in (1, 5, 15, 40, 200))
    ]
    assert not set(ids(sources, "forgotten")) & set(ids(sources, "new"))
    assert not set(ids(sources, "forgotten")[:10]) & set(ids(sources, "classic")[:10])


@pytest.mark.parametrize(
    ("source", "left"),
    [
        (started(1, 0.0), 32),
        (started(1, 0.5), 17),
        (started(1, 0.0, nb_rounds=5), 32),
        (started(1, 0.2, nb_rounds=12), 50),
        (started(1, 56 / 60, nb_rounds=1), 4),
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
    assert duel["kinds"] == ["classic"]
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
    def mixes() -> dict[str, list[int]]:
        return {m["kind"]: m["playlist_ids"] for m in client.get(f"{API}/suggestions", headers=auth).json()["mixes"]}

    def later(**time) -> None:
        with session_factory() as db:
            for played in db.query(Comparison):
                played.created_at -= timedelta(**time)
            db.commit()

    first, *others = library
    for a, b in ((100, 101), (102, 103), (104, 105)):
        play(client, auth, first, a, b)
    assert set(mixes()) == {"classic"}, "all are new, until the session is over"
    later(hours=2)
    assert mixes()["classic"][0] == first
    assert set(mixes()["new"]) == set(others)
    for _ in range(6):
        answer(client, auth, next_in_mix(client, auth, "new").json())
    assert set(mixes()["new"]) == set(others), "what is played does not change the mix it comes from"
    later(days=40)
    assert set(mixes()) == {"classic", "records", "forgotten"}
    assert set(next_in_mix(client, auth).json()["kinds"]) == {"classic", "records", "forgotten"}


def test_only_what_one_ranks(client, auth, library):
    other = sign_up(client, "max")
    assert next_in_mix(client, other).status_code == 409
    assert client.get(f"{API}/suggestions", headers=other).json()["mixes"] == []
    assert next_in_mix(client, auth, "unknown").status_code == 422


def test_a_guest_can_play_a_mix_at_once(client, deezer):
    """The tracks of the demo come with the first duel."""
    headers = guest(client)
    duel = next_in_mix(client, headers).json()
    assert answer(client, headers, duel)["nb_comparisons"] == 1


def archive(client, auth, playlist_id, is_archived=True) -> None:
    res = client.patch(f"{API}/playlists/{playlist_id}", json={"is_archived": is_archived}, headers=auth)
    assert res.status_code == 200 and res.json()["is_archived"] is is_archived


def test_an_archived_ranking_is_not_suggested_but_can_still_be_played(client, auth, library):
    first, *others = library
    archive(client, auth, first)
    assert {next_in_mix(client, auth).json()["playlist_id"] for _ in range(20)} == set(others)
    suggested = client.get(f"{API}/suggestions", headers=auth).json()
    assert first not in {i for mix in suggested["mixes"] for i in mix["playlist_ids"]}

    # Opened by itself, it is a ranking like any other, and playing it does not take it out.
    duel = client.get(f"{API}/matchups/next", params={"playlist_id": first}, headers=auth).json()
    answer(client, auth, duel)
    shown = {p["playlist_id"]: p for p in client.get(f"{API}/playlists", headers=auth).json()}
    assert (shown[first]["nb_comparisons"], shown[first]["is_archived"], shown[others[0]]["is_archived"]) == (
        1,
        True,
        False,
    )
    archive(client, auth, first, False)
    # The mix does not ask twice in a row about the same one.
    answer(client, auth, next_in_mix(client, auth).json())
    assert first in {next_in_mix(client, auth).json()["playlist_id"] for _ in range(60)}


def test_only_its_owner_archives_a_ranking(client, auth, library):
    max_ = sign_up(client, "max")
    res = client.patch(f"{API}/playlists/{library[0]}", json={"is_archived": True}, headers=max_)
    assert res.status_code == 404
