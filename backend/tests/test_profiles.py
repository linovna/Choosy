import random
import time

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import update
from test_api import API, guest, import_playlist, play
from test_social import add, ask, my_id

from app.models import AppUser, PlaylistTrack
from app.services.agreement_service import count_pairs, ranks

VISIBILITIES = ("private", "friends", "public")


def befriend(client, a, b) -> None:
    for who, other in ((a, b), (b, a)):
        name = client.get(f"{API}/users/me", headers=other).json()["username"]
        assert ask(client, who, name).status_code == 200


def profile(client, auth, username) -> dict:
    res = client.get(f"{API}/profiles", params={"username": username}, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def show_to(client, auth, visibility) -> None:
    res = client.patch(f"{API}/users/me", json={"visibility": visibility}, headers=auth)
    assert res.status_code == 200 and res.json()["visibility"] == visibility


def hide(client, auth, playlist_id, is_hidden=True) -> None:  # noqa: F811
    res = client.patch(f"{API}/playlists/{playlist_id}", json={"is_hidden": is_hidden}, headers=auth)
    assert res.status_code == 200 and res.json()["is_hidden"] is is_hidden


def listed(client, auth, username, kind="playlist"):
    return client.get(f"{API}/profiles/playlists", params={"username": username, "kind": kind}, headers=auth)


def rate(session_factory, playlist_id, ratings, matches=5, doubt=60) -> None:  # noqa: F811
    with session_factory() as db:
        for track_id, rating in ratings.items():
            db.execute(
                update(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id == track_id)
                .values(elo_rating=rating, doubt=doubt, matches_played=matches, wins=matches, losses=0, draws=0)
            )
        db.commit()


@pytest.fixture
def people(client, auth) -> dict[str, dict[str, str]]:
    """Lea and Max are friends, Max and Zoe too. Tom knows nobody."""
    who = {"lea": auth} | {name: sign_up(client, name) for name in ("max", "zoe", "tom")}
    befriend(client, who["lea"], who["max"])
    befriend(client, who["max"], who["zoe"])
    return who


# --- visibility ---


@pytest.mark.parametrize("is_hidden", [False, True])
@pytest.mark.parametrize(("visibility", "readers"), zip(VISIBILITIES, ([], ["max"], ["max", "tom"]), strict=True))
def test_who_can_look(client, auth, people, playlist_id, visibility, readers, is_hidden):  # noqa: F811
    """One choice for the account decides for the profile and for everything on it."""
    show_to(client, auth, visibility)
    hide(client, auth, playlist_id, is_hidden)
    url = f"{API}/playlists/{playlist_id}"
    visitors = {"max": people["max"], "tom": people["tom"], "guest": guest(client)}
    for name, who in visitors.items():
        expected = 200 if name in readers and not is_hidden else 404
        assert client.get(url, headers=who).status_code == expected, name
        assert client.get(f"{url}/tracks", headers=who).status_code == expected, name
        assert client.get(f"{API}/playlists", headers=who).json() == [] or name == "guest"
        # Looking is all they can do.
        assert client.get(f"{url}/members", headers=who).status_code == 404
        assert client.get(f"{API}/matchups/next?playlist_id={playlist_id}", headers=who).status_code == 404
        assert client.post(f"{url}/sync", headers=who).status_code == 404
        assert client.patch(url, json={"is_hidden": False}, headers=who).status_code == 404
        assert client.delete(url, headers=who).status_code == 404
        assert client.delete(f"{url}/tracks/101", headers=who).status_code == 404
        assert client.post(f"{url}/members", json={"user_id": 1}, headers=who).status_code == 404
        vote = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A"}
        assert client.post(f"{API}/matchups/result", json=vote, headers=who).status_code == 404
        if name == "guest":
            assert listed(client, who, "lea").status_code == 403
            continue
        assert client.get(f"{API}/tracks/101/preview", headers=who).status_code == expected, name
        body, full = profile(client, who, "lea"), listed(client, who, "lea")
        if name in readers:
            shown = [] if is_hidden else [playlist_id]
            assert [p["playlist_id"] for p in body["playlists"]] == [p["playlist_id"] for p in full.json()] == shown
            assert body["nb_playlists"] == len(shown)
        else:
            user = {
                "user_id": my_id(client, auth),
                "username": "lea",
                "avatar_url": None,
                "avatar_design": None,
                "record_skin": None,
            }
            assert body == {"hidden": True, "user": user, "relation": "friends" if name == "max" else "none"}
            assert full.status_code == 403
    # One sees everything on one's own profile.
    assert [p["is_hidden"] for p in profile(client, auth, "lea")["playlists"]] == [is_hidden]


def test_roles(client, auth, people, playlist_id):  # noqa: F811
    add(client, auth, playlist_id, my_id(client, people["max"]))
    roles = {"lea": "owner", "max": "member", "tom": "viewer"}
    for name, role in roles.items():
        assert client.get(f"{API}/playlists/{playlist_id}", headers=people[name]).json()["role"] == role
    assert [p["role"] for p in client.get(f"{API}/playlists", headers=people["max"]).json()] == ["member"]


def test_everything_is_public_until_told_otherwise(client, auth, playlist_id):  # noqa: F811
    assert client.get(f"{API}/users/me", headers=auth).json()["visibility"] == "public"
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["is_hidden"] is False
    hide(client, auth, playlist_id)
    assert import_playlist(client, auth, overwrite=True).json()["playlist"]["is_hidden"] is True, "starting over"
    assert client.patch(f"{API}/users/me", json={"visibility": "all"}, headers=auth).status_code == 422


def test_ending_a_friendship_closes_the_playlists_for_friends(client, auth, people, playlist_id):  # noqa: F811
    show_to(client, auth, "friends")
    assert client.get(f"{API}/playlists/{playlist_id}", headers=people["max"]).status_code == 200
    client.delete(f"{API}/friends/{my_id(client, people['max'])}", headers=auth)
    assert client.get(f"{API}/playlists/{playlist_id}", headers=people["max"]).status_code == 404


# --- profiles ---


def test_profile(client, auth, people, playlist_id, session_factory):  # noqa: F811
    for _ in range(3):
        play(client, auth, playlist_id)
    befriend(client, auth, people["zoe"])
    body = profile(client, people["zoe"], "lea")
    assert body["user"] == {
        "user_id": my_id(client, auth),
        "username": "lea",
        "avatar_url": None,
        "avatar_design": None,
        "record_skin": None,
    }
    assert (body["relation"], body["nb_friends"], body["nb_comparisons"], body["nb_playlists"]) == ("friends", 2, 3, 1)
    assert [u["username"] for u in body["mutual_friends"]] == ["max"]
    [shown] = body["playlists"]
    assert (shown["podium"], body["favourites"]) == ([], []), "still mostly luck"

    rate(session_factory, playlist_id, {101: 900})
    with session_factory() as db:
        others = PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id != 101
        db.execute(update(PlaylistTrack).where(*others).values(matches_played=0, wins=0, losses=0, draws=0))
        db.commit()
    assert profile(client, people["zoe"], "lea")["favourites"] == [], "the playlist has barely started"

    rate(session_factory, playlist_id, {101: 900, 102: 1000, 103: 700, 104: 800})
    assert [t["track_id"] for t in profile(client, people["zoe"], "lea")["favourites"]] == [102, 101, 104, 103]
    [shown] = profile(client, people["zoe"], "lea")["playlists"]
    assert [t["track_id"] for t in shown["podium"]] == [102, 101, 104]
    add(client, auth, playlist_id, my_id(client, people["max"]))
    assert profile(client, people["zoe"], "lea")["favourites"] == [], "the ratings of a group"


def test_relations(client, auth, people):
    assert profile(client, auth, "tom")["relation"] == "none"
    ask(client, auth, "tom")
    assert profile(client, auth, "tom")["relation"] == "sent"
    assert profile(client, people["tom"], "lea")["relation"] == "received"


def test_profiles_and_guests(client, auth, deezer):
    headers = guest(client)
    name = client.get(f"{API}/users/me", headers=headers).json()["username"]
    get = lambda who, username: client.get(f"{API}/profiles", params={"username": username}, headers=who)  # noqa: E731
    assert get(headers, "lea").status_code == 403
    [sample] = client.get(f"{API}/playlists", headers=headers).json()
    url = f"{API}/playlists/{sample['playlist_id']}"
    assert client.get(url, headers=auth).status_code == 404, "the public playlist of a guest"
    assert client.patch(url, json={"title": "Mine"}, headers=headers).status_code == 200
    assert get(auth, name).status_code == 404
    assert get(auth, "nobody").status_code == 404


@pytest.mark.parametrize("name", ["a/b c", "me", "é?&#%"])
def test_any_username_has_a_profile(client, auth, name):
    client.patch(f"{API}/users/me", json={"username": name}, headers=auth)
    assert profile(client, auth, name)["user"]["username"] == name


def test_accepting_a_request_opens_a_profile_for_friends(client, auth, people):
    show_to(client, auth, "friends")
    ask(client, people["tom"], "lea")
    assert profile(client, people["tom"], "lea")["relation"] == "sent"
    ask(client, auth, "tom")
    assert profile(client, people["tom"], "lea")["hidden"] is False


def test_a_private_owner_keeps_the_members_of_a_playlist(client, auth, people, playlist_id):  # noqa: F811
    add(client, auth, playlist_id, my_id(client, people["max"]))
    show_to(client, auth, "private")
    play(client, people["max"], playlist_id)
    assert client.get(f"{API}/playlists/{playlist_id}", headers=people["max"]).json()["role"] == "member"


def test_a_full_profile(client, auth, people, deezer):
    """The first page has a few of each kind and the counts; each kind has its own list."""
    deezer.tracks = deezer.tracks[:2]
    for kind, count in (("album", 7), ("playlist", 6)):
        for i in range(1, count + 1):
            assert import_playlist(client, auth, ref=f"https://www.deezer.com/{kind}/{i}").status_code == 200
    most_ranked = listed(client, auth, "lea", "album").json()[3]["playlist_id"]
    play(client, auth, most_ranked)
    body = profile(client, people["tom"], "lea")
    assert (body["nb_albums"], body["nb_playlists"]) == (7, 6)
    assert (len(body["albums"]), len(body["playlists"])) == (5, 5)
    albums = listed(client, people["tom"], "lea", "album").json()
    assert albums[0]["playlist_id"] == body["albums"][0]["playlist_id"] == most_ranked
    assert [a["kind"] for a in albums] == ["album"] * 7
    assert {p["kind"] for p in listed(client, people["tom"], "lea").json()} == {"playlist"}
    assert listed(client, people["tom"], "nobody").status_code == 404


# --- agreement ---


def test_agreement(client, auth, people, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    lea = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    max_ = import_playlist(client, people["max"]).json()["playlist"]["playlist_id"]
    assert profile(client, people["max"], "lea")["agreement"] is None, "nothing ranked yet"

    rate(session_factory, lea, {i: 1000 - i for i in range(1, 9)}, matches=2)
    # The first stays first, and the second becomes last.
    rate(session_factory, max_, {1: 1000, 2: 100, **{i: 1000 - i for i in range(3, 9)}}, matches=2)
    for viewer, other in (("max", "lea"), ("lea", "max")):
        agreement = profile(client, people[viewer], other)["agreement"]
        assert agreement["share"] == pytest.approx(22 / 28)
        assert agreement["nb_tracks"] == 8
        assert [t["track_id"] for t in agreement["both_love"]] == [1]
        assert [d["track"]["track_id"] for d in agreement["disagreements"]] == [2]
    assert (agreement["disagreements"][0]["my_rank"], agreement["disagreements"][0]["their_rank"]) == (2, 8)


def test_the_places_of_a_disagreement_are_those_of_the_playlist_page(client, auth, people, deezer, session_factory):
    """Between equal ratings, the page keeps the order of Deezer, whatever the ids."""
    deezer.tracks = [deezer_track(i) for i in range(8, 0, -1)]
    ids = {name: import_playlist(client, people[name]).json()["playlist"]["playlist_id"] for name in ("lea", "max")}
    rate(session_factory, ids["lea"], dict.fromkeys(range(2, 9), 1000) | {1: 1001})
    rate(session_factory, ids["max"], {i: 1000 + i for i in range(1, 8)} | {8: 1})
    tracks = client.get(f"{API}/playlists/{ids['lea']}/tracks", headers=auth).json()
    page = {row["track"]["track_id"]: place for place, row in enumerate(tracks, start=1)}
    disagreements = profile(client, auth, "max")["agreement"]["disagreements"]
    assert disagreements
    assert all(d["my_rank"] == page[d["track"]["track_id"]] for d in disagreements)


def test_agreement_does_not_reveal_a_hidden_playlist(client, auth, people, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    ids = {name: import_playlist(client, people[name]).json()["playlist"]["playlist_id"] for name in ("lea", "max")}
    for playlist in ids.values():
        rate(session_factory, playlist, {i: 1000 - i for i in range(1, 9)})
    hide(client, auth, ids["lea"])
    assert profile(client, people["max"], "lea")["agreement"] is None
    assert profile(client, auth, "max")["agreement"]["share"] == 1, "her own playlist can stay hidden"


# --- strangers with the same taste ---


def similar(client, auth) -> dict[str, float]:
    res = client.get(f"{API}/friends/similar", headers=auth)
    assert res.status_code == 200, res.text
    return {p["username"]: p["agreement"] for p in res.json()}


@pytest.fixture
def same_taste(client, people, deezer, session_factory) -> dict[str, int]:
    """Everyone ranks the same twelve songs in the same order, but Ann, who reverses it."""
    people["ann"] = sign_up(client, "ann")
    deezer.tracks = [deezer_track(i) for i in range(1, 13)]
    ids = {name: import_playlist(client, who).json()["playlist"]["playlist_id"] for name, who in people.items()}
    for name, playlist_id in ids.items():
        play(client, people[name], playlist_id)
        rate(session_factory, playlist_id, {i: 1000 + (i if name == "ann" else -i) for i in range(1, 13)})
    return ids


def test_strangers_with_the_same_taste(client, people, same_taste):
    # Max is a friend, Zoe a friend of a friend, and Ann likes the opposite.
    assert similar(client, people["lea"]) == {"tom": 1}
    assert set(similar(client, people["tom"])) == {"lea", "max", "zoe"}
    ask(client, people["lea"], "tom")
    assert similar(client, people["lea"]) == {}, "asked already"


def test_nothing_hidden_makes_a_suggestion(client, people, same_taste):
    for visibility, expected in (("friends", {}), ("private", {}), ("public", {"tom": 1})):
        show_to(client, people["tom"], visibility)
        assert similar(client, people["lea"]) == expected, visibility
    hide(client, people["tom"], same_taste["tom"])
    assert similar(client, people["lea"]) == {}
    hide(client, people["tom"], same_taste["tom"], False)
    client.patch(f"{API}/users/me", json={"is_suggested": False}, headers=people["tom"])
    assert similar(client, people["lea"]) == {}


def test_a_few_songs_agree_by_luck(client, people, same_taste, session_factory):
    """Over five songs, seven pairs out of ten in the same order say nothing."""
    with session_factory() as db:
        db.execute(update(PlaylistTrack).values(matches_played=0, wins=0, losses=0, draws=0))
        db.commit()
    rate(session_factory, same_taste["lea"], {1: 5, 2: 4, 3: 3, 4: 2, 5: 1})
    rate(session_factory, same_taste["tom"], {1: 2, 2: 5, 3: 4, 4: 3, 5: 1})
    assert profile(client, people["lea"], "tom")["agreement"]["share"] == pytest.approx(0.7)
    assert similar(client, people["lea"]) == {}


def test_count_pairs():
    up = {i: float(i) for i in range(5)}
    down = {i: -float(i) for i in range(5)}
    assert count_pairs(up, up) == (10, 0)
    assert count_pairs(up, down) == (0, 10)
    assert count_pairs({1: 1, 2: 1, 3: 2}, {1: 1, 2: 5, 3: 5}) == (1, 0), "ties do not count"
    assert count_pairs({1: 1, 2: 2}, {3: 1, 4: 2}) == (0, 0)


def test_ranks_keep_the_order_of_the_playlist_page():
    assert ranks({4: 99, 2: 9, 3: 5, 1: 5}, {1, 2, 3}) == {2: 1, 3: 2, 1: 3}


def test_count_pairs_matches_the_definition_and_is_fast():
    rng = random.Random(1)
    a, b = ({i: rng.randrange(20) for i in range(60)} for _ in range(2))
    signs = [(a[i] - a[j]) * (b[i] - b[j]) for i in range(60) for j in range(i)]
    assert count_pairs(a, b) == (sum(s > 0 for s in signs), sum(s < 0 for s in signs))
    a, b = ({i: rng.random() for i in range(10_000)} for _ in range(2))
    start = time.perf_counter()
    count_pairs(a, b)
    assert time.perf_counter() - start < 1


# --- suggestions ---


def suggested(client, auth) -> dict[str, int]:
    res = client.get(f"{API}/friends/suggestions", headers=auth)
    assert res.status_code == 200 and "@" not in res.text
    return {s["username"]: s["nb_mutual_friends"] for s in res.json()}


def test_friends_of_friends_are_suggested(client, auth, people):
    assert suggested(client, auth) == {"zoe": 1}
    assert suggested(client, people["zoe"]) == {"lea": 1}
    assert suggested(client, people["max"]) == suggested(client, people["tom"]) == {}

    # Tom becomes a closer match than Zoe.
    ann = sign_up(client, "ann")
    for friend in ("lea", "tom"):
        befriend(client, ann, people[friend])
    befriend(client, people["max"], people["tom"])
    assert list(suggested(client, auth).items()) == [("tom", 2), ("zoe", 1)]


def test_who_is_not_suggested(client, auth, people, session_factory):
    ask(client, people["zoe"], "tom")
    assert "tom" not in suggested(client, people["max"]), "a request is not a friendship"
    ask(client, auth, "zoe")
    assert suggested(client, auth) == suggested(client, people["zoe"]) == {}, "already asked"
    client.delete(f"{API}/friends/{my_id(client, people['zoe'])}", headers=auth)
    assert "zoe" in suggested(client, auth)

    res = client.patch(f"{API}/users/me", json={"is_suggested": False}, headers=people["zoe"])
    assert res.json()["is_suggested"] is False
    assert suggested(client, auth) == {}
    client.patch(f"{API}/users/me", json={"is_suggested": True}, headers=people["zoe"])
    with session_factory() as db:
        db.execute(update(AppUser).where(AppUser.username == "zoe").values(is_active=False))
        db.commit()
    assert suggested(client, auth) == {}
