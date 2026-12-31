"""The final: who enters it, how it ends, and what the profile then shows."""

import math
import random
import time
from collections import Counter

import pytest
from conftest import deezer_track, preview_url, sign_up
from sqlalchemy import update
from test_api import API, guest, import_playlist
from test_profiles import hide, profile, rate

from app.core.ranking import FAVOURITES, FINAL_DUELS, FINALISTS, FINALISTS_PER_RANKING
from app.models import PlaylistTrack, Track
from app.services.final_service import Duel, Final
from app.services.preview_service import expires_at
from app.services.standout_service import Contender, choose_finalists, guess_favourites, standout_chance


def chance(ratings, doubt=60.0, of=0):
    return standout_chance(
        ratings[of],
        doubt,
        size=len(ratings),
        total=sum(ratings),
        total_squares=sum(r * r for r in ratings),
        total_doubt2=doubt**2 * len(ratings),
    )


def ordinary(size, lead=0.0):
    """Evenly spread like a normal law, the first track pushed further by ``lead`` points."""
    rng = random.Random(1)
    ratings = sorted((rng.gauss(1000, 300) for _ in range(size)), reverse=True)
    return [ratings[1] + 80 + lead, *ratings[1:]]


# --- who stands out ---


def test_a_wide_lead_stands_out_more():
    assert chance(ordinary(12, 400)) < chance(ordinary(12, 200)) < chance(ordinary(12))


def test_an_uncertain_lead_stands_out_less():
    assert chance(ordinary(12, 300), doubt=200) > chance(ordinary(12, 300), doubt=50)


def test_a_long_ranking_helps_without_deciding():
    tops = {
        size: [chance([1000 + 300 * q for q in quantiles(size)], of=place) for place in range(5)] for size in (12, 100)
    }
    assert tops[100][0] < tops[12][0]
    assert tops[100][4] > tops[12][0], "the fifth of a hundred does not go before the first of an album"
    assert chance(ordinary(12, 500)) < tops[100][0], "nor does the first of a hundred before a wide lead"


def quantiles(size):
    """What an ordinary ranking of this size looks like."""
    from statistics import NormalDist

    return [NormalDist().inv_cdf(1 - (i + 0.5) / size) for i in range(size)]


def contender(track_id, playlist_id=1, chance=0.1, song=None):
    return Contender(track_id, playlist_id, (song or f"song {track_id}", "artist"), chance)


def test_a_ranking_does_not_take_every_place():
    crowd = [contender(i, 1, i / 1000) for i in range(1, 10)] + [contender(i, i, 0.5) for i in range(20, 40)]
    chosen = choose_finalists(crowd)
    assert len(chosen) == FINALISTS
    assert Counter(c.playlist_id for c in chosen)[1] == FINALISTS_PER_RANKING


def test_a_newcomer_must_stand_out_clearly_more():
    old = [contender(i, i, 0.2) for i in range(FINALISTS)]
    known = {c.track_id for c in old}
    ids = lambda newcomer, seated=(): {  # noqa: E731
        c.track_id for c in choose_finalists([*old, contender(99, 99, newcomer)], known=known, seated=seated)
    }
    assert 99 not in ids(0.18)
    assert 99 in ids(0.1)
    assert 99 not in ids(0.1, seated=known), "the first ones only lose their place in a duel"


def test_a_song_enters_once():
    """The same one on the album and on a compilation has two ids."""
    versions = [contender(1, 1, 0.1, "One More Time"), contender(2, 2, 0.2, "One More Time")]
    assert [c.track_id for c in choose_finalists(versions)] == [1]
    assert [c.track_id for c in choose_finalists(versions, known={2})] == [2], "the one that already played"
    assert guess_favourites(versions) == [1]


def test_the_guess_goes_round_the_rankings():
    crowd = [contender(1, 1, 0.01), contender(2, 1, 0.02), contender(3, 2, 0.3), contender(4, 3, 0.2)]
    assert guess_favourites(crowd) == [1, 4, 3, 2]


# --- the duels ---


@pytest.mark.parametrize("seed", range(5))
def test_a_final_ends_soon_and_finds_the_favourites(seed):
    rng = random.Random(seed)
    contenders = [contender(i, i // 3, 0.1 + i / 100) for i in range(FINALISTS)]
    taste = rng.sample(range(FINALISTS), FINALISTS)
    duels: list[Duel] = []
    while not (final := Final(contenders, duels)).is_over:
        a, b = final.choose_duel(rng)
        duels.append(Duel(a, b, "A" if taste[a] > taste[b] else "B"))
    assert len(duels) <= FINALISTS * FINAL_DUELS / 2 + 3
    best = sorted(range(FINALISTS), key=lambda t: -taste[t])
    assert len({*final.order()[:FAVOURITES]} & {*best[:FAVOURITES]}) >= 4

    # A newcomer plays its duels without starting everything again.
    duels[-1] = Duel(*duels[-1].pair, duels[-1].result, is_last=True)
    contenders.append(contender(50, 50, 0.001))
    before = len(duels)
    assert not Final(contenders, duels).is_over
    assert set(Final(contenders, duels).placed[:FAVOURITES]) == set(final.order()[:FAVOURITES])
    while not (final := Final(contenders, duels)).is_over:
        a, b = final.choose_duel(rng)
        duels.append(Duel(a, b, "A+" if a == 50 or (b != 50 and taste[a] > taste[b]) else "B+"))
    assert len(duels) - before <= 3 * FINAL_DUELS
    assert final.order()[0] == 50


def test_skipping_everything_still_ends():
    contenders = [contender(i, i) for i in range(FINALISTS)]
    duels: list[Duel] = []
    while not (final := Final(contenders, duels)).is_over:
        duels.append(Duel(*final.choose_duel(), "S"))
        assert len(duels) < 100
    assert math.isclose(final.progress, 1)
    assert final.placed == [], "nothing was answered"


# --- through the API ---


@pytest.fixture
def rankings(client, auth, deezer, session_factory):
    """Three albums' worth of tracks, ranked. The first of the last one is far ahead."""
    ids = []
    for n, lead in ((1, 0), (2, 0), (3, 900)):
        tracks = range(n * 10 + 1, n * 10 + 9)
        deezer.tracks = [deezer_track(t) for t in tracks]
        ref = f"https://www.deezer.com/playlist/{n}"
        ids.append(import_playlist(client, auth, ref=ref).json()["playlist"]["playlist_id"])
        rate(session_factory, ids[-1], {t: 1200 - 50 * i + lead * (i == 0) for i, t in enumerate(tracks)})
    return ids


def final_of(client, auth):
    res = client.get(f"{API}/final", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def submit(client, auth, duel, result="A", **more):
    body = {"track_a_id": duel["track_a"]["track"]["track_id"], "track_b_id": duel["track_b"]["track"]["track_id"]}
    return client.post(f"{API}/final/result", json=body | {"result": result} | more, headers=auth)


def play_out(client, auth, favourite):
    """To the end: the ``favourite`` always wins, then the lowest id. Gives the last answer."""
    duel = client.get(f"{API}/final/next", headers=auth).json()
    for _ in range(60):
        a, b = (duel[side]["track"]["track_id"] for side in ("track_a", "track_b"))
        res = submit(client, auth, duel, "A" if a == favourite or (b != favourite and a < b) else "B")
        assert res.status_code == 200, res.text
        if res.json()["progress"] == 1:
            return res.json()
        duel = res.json()["next"]
    raise AssertionError("it never ends")


def test_it_opens_with_enough_rankings(client, auth, rankings):
    final = final_of(client, auth)
    assert (final["rankings_needed"], final["is_decided"], final["is_over"], final["progress"]) == (0, False, False, 0)
    assert len(final["finalists"]) == 3 * FINALISTS_PER_RANKING
    first = final["finalists"][0]
    assert (first["track"]["track_id"], first["playlist_title"]) == (31, "Road trip"), "the one far ahead"

    hide(client, auth, rankings[0])
    assert final_of(client, auth)["rankings_needed"] == 1
    assert client.get(f"{API}/final/next", headers=auth).status_code == 409
    assert final_of(client, sign_up(client, "max"))["rankings_needed"] == 3


def test_the_clearest_favourite(client, auth, rankings, session_factory):
    clearest = lambda: client.get(f"{API}/final/clearest", headers=auth).json()  # noqa: E731
    ids_of = lambda n: range(n * 10 + 1, n * 10 + 9)  # noqa: E731
    first, ids = rankings[0], ids_of(1)
    assert clearest()["playlist_id"] == rankings[2]
    rate(session_factory, first, {t: 2900 if t == ids[2] else 800 - i for i, t in enumerate(ids)})
    found = clearest()
    assert (found["track"]["track_id"], found["playlist_id"]) == (ids[2], first)
    assert len(found["ratings"]) == len(ids) and found["ratings"] == sorted(found["ratings"], reverse=True)
    for n, ranking in enumerate(rankings, 1):
        rate(session_factory, ranking, {t: 800 - 40 * i for i, t in enumerate(ids_of(n))})
    assert clearest() is None


def test_the_profile_shows_the_winners(client, auth, rankings):
    zoe = sign_up(client, "zoe")
    body = profile(client, zoe, "lea")
    assert body["favourites_are_chosen"] is False
    assert [t["track_id"] for t in body["favourites"]][0] == 31
    assert {t["track_id"] // 10 for t in body["favourites"][:3]} == {1, 2, 3}, "one of each ranking first"

    last = play_out(client, auth, favourite=23)
    final = final_of(client, auth)
    assert final["is_over"] and final["is_decided"]
    winners = [f["track"]["track_id"] for f in final["finalists"][:FAVOURITES]]
    assert winners[0] == 23
    for viewer in (auth, zoe):
        body = profile(client, viewer, "lea")
        assert body["favourites_are_chosen"] is True
        assert [t["track_id"] for t in body["favourites"]] == winners

    # A hidden ranking takes its tracks with it, and brings them back as they were.
    hide(client, auth, rankings[1])
    shown = [t["track_id"] for t in profile(client, zoe, "lea")["favourites"]]
    assert shown and not [t for t in shown if t // 10 == 2]
    hide(client, auth, rankings[1], False)
    assert [t["track_id"] for t in profile(client, zoe, "lea")["favourites"]] == winners

    # So does an archived one.
    for is_archived in (True, False):
        client.patch(f"{API}/playlists/{rankings[1]}", json={"is_archived": is_archived}, headers=auth)
        assert any(f["track"]["track_id"] // 10 == 2 for f in final_of(client, auth)["finalists"]) is not is_archived
    assert [t["track_id"] for t in profile(client, zoe, "lea")["favourites"]] == winners

    # One can go on, then take it all back, up to the end of the final itself.
    more = submit(client, auth, client.get(f"{API}/final/next", headers=auth).json()).json()
    undo = lambda i: client.delete(f"{API}/final/{i}", headers=auth).status_code  # noqa: E731
    assert undo(last["comparison_id"]) == 409
    assert client.delete(f"{API}/final/{more['comparison_id']}", headers=zoe).status_code == 404
    assert undo(more["comparison_id"]) == undo(last["comparison_id"]) == 200
    assert final_of(client, auth)["is_decided"] is False
    assert profile(client, zoe, "lea")["favourites_are_chosen"] is False


def test_the_last_answer_can_become_much_better(client, auth, rankings):
    duel = client.get(f"{API}/final/next", headers=auth).json()
    first = submit(client, auth, duel).json()
    second = submit(client, auth, duel, "A+", replaces=first["comparison_id"]).json()
    assert second["rating_a_before"] == first["rating_a_before"]
    assert second["rating_a_after"] > first["rating_a_after"]
    assert submit(client, auth, first["next"], replaces=second["comparison_id"]).status_code == 400
    assert client.delete(f"{API}/final/{second['comparison_id']}", headers=auth).status_code == 200
    assert client.get(f"{API}/final", headers=auth).json()["progress"] == 0


def test_a_final_ready_ahead_counts_each_answer_once(client, auth, rankings):
    ask = lambda *waiting: client.get(f"{API}/final/next", params={"waiting": waiting}, headers=auth).json()  # noqa: E731
    text = lambda duel: "-".join(str(duel[side]["track"]["track_id"]) for side in ("track_a", "track_b"))  # noqa: E731
    first = ask()
    second = ask(text(first))
    assert not set(text(first).split("-")) & set(text(second).split("-"))
    saved = [submit(client, auth, first, key="from-the-phone", waiting=[text(second)]).json() for _ in range(2)]
    assert saved[0]["comparison_id"] == saved[1]["comparison_id"]
    assert saved[0]["progress"] == saved[1]["progress"]
    for answer in saved:
        assert not set(text(second).split("-")) & set(text(answer["next"]).split("-"))


def test_an_answer_tells_what_the_final_then_shows(client, auth, rankings):
    places = lambda: {f["track"]["track_id"]: i for i, f in enumerate(final_of(client, auth)["finalists"], 1)}  # noqa: E731
    before, duel = places(), client.get(f"{API}/final/next", headers=auth).json()
    for n in range(12):
        res = submit(client, auth, duel, "ABD"[n % 3]).json()
        after = places()
        for p in res["move"]["around"]:
            track_id = p["track"]["track_id"]
            assert (p["place_before"], p["place"]) == (before[track_id], after[track_id])
        # The next duel knows the ratings that the page is given.
        before, duel = after, client.get(f"{API}/final/next", headers=auth).json()
        ratings = {p["track"]["track_id"]: p["elo_rating"] for p in res["move"]["around"]}
        for side in (duel["track_a"], duel["track_b"]):
            assert ratings.get(side["track"]["track_id"], side["elo_rating"]) == side["elo_rating"]
    assert submit(client, auth, duel, "S").json()["move"] is None


def test_a_new_ranking_sends_challengers(client, auth, rankings, deezer, session_factory):
    play_out(client, auth, favourite=31)
    winners = [t["track_id"] for t in profile(client, auth, "lea")["favourites"]]
    deezer.tracks = [deezer_track(t) for t in range(41, 49)]
    new = import_playlist(client, auth, ref="https://www.deezer.com/playlist/4").json()["playlist"]["playlist_id"]
    rate(session_factory, new, {t: 1200 - 50 * i for i, t in enumerate(range(41, 49))})
    final = final_of(client, auth)
    assert final["is_decided"] and not final["is_over"]
    assert {f["track"]["track_id"] for f in final["finalists"] if not f["is_settled"]} == {41, 42, 43}
    assert [t["track_id"] for t in profile(client, auth, "lea")["favourites"]] == winners, "until they win"


def test_only_tracks_of_the_final_are_accepted(client, auth, rankings):
    duel = client.get(f"{API}/final/next", headers=auth).json()
    a = duel["track_a"]["track"]["track_id"]
    send = lambda b, result="A": client.post(  # noqa: E731
        f"{API}/final/result", json={"track_a_id": a, "track_b_id": b, "result": result}, headers=auth
    )
    assert (send(a).status_code, send(18).status_code, send(999).status_code) == (400, 404, 404)
    res = submit(client, auth, duel).json()
    assert res["rating_a_after"] > res["rating_a_before"] and res["rating_b_after"] < res["rating_b_before"]


def test_an_answer_with_a_number_that_deezer_replaced_counts(client, auth, rankings, deezer):
    duel = client.get(f"{API}/final/next", headers=auth).json()
    a = duel["track_a"]["track"]["track_id"]
    deezer.tracks = [
        deezer_track(900 if t == a else t, isrc=f"TEST{t}") for t in range(a // 10 * 10 + 1, a // 10 * 10 + 9)
    ]
    assert client.post(f"{API}/playlists/{rankings[a // 10 - 1]}/sync", headers=auth).json()["added"] == []
    res = submit(client, auth, duel)
    assert res.status_code == 200, res.text
    assert 900 in {f["track"]["track_id"] for f in final_of(client, auth)["finalists"]}
    # Changed for a "much better", as the phone then does.
    assert submit(client, auth, duel, "A+", replaces=res.json()["comparison_id"]).status_code == 200


def test_expired_previews_are_renewed_before_the_duel(client, auth, rankings, deezer, session_factory):
    duel = client.get(f"{API}/final/next", headers=auth).json()
    with session_factory() as db:
        db.execute(update(Track).values(preview_url=preview_url(1, minutes=-1)))
        db.commit()
    assert submit(client, auth, duel).json()["next"] is None, "the answer does not wait for Deezer"
    deezer.calls.clear()
    after = client.get(f"{API}/final/next", headers=auth).json()
    assert deezer.calls
    for side in ("track_a", "track_b"):
        assert expires_at(after[side]["track"]["preview_url"]) > time.time()


def test_a_guest_can_play_it_too(client, deezer):
    assert final_of(client, guest(client))["rankings_needed"] == 3


def test_a_track_of_a_final_is_kept(client, auth, rankings, session_factory):
    """Deleted, it would take its duels along."""
    from app.services.cleanup_service import CleanupService

    play_out(client, auth, favourite=31)
    for playlist_id in rankings:
        client.delete(f"{API}/playlists/{playlist_id}", headers=auth)
    with session_factory() as db:
        assert db.query(PlaylistTrack).count() == 0
        CleanupService._delete_tracks(db)
        kept = {track_id for (track_id,) in db.query(Track.track_id)}
    assert 31 in kept and 18 not in kept
