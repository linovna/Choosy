from datetime import UTC, datetime, timedelta

import pytest
from conftest import code_of, deezer_track, refresh_figures, sign_up
from sqlalchemy import update
from test_api import API, guest, import_playlist, play
from test_social import ask, my_id

from app.models import AppUser, PlaylistTrack

VISIBILITIES = ("private", "friends", "public")


def befriend(client, a, b) -> None:
    for who, other in ((a, b), (b, a)):
        name = client.get(f"{API}/users/me", headers=other).json()["username"]
        assert ask(client, who, name).status_code == 200


def profile(client, auth, username) -> dict:
    res = client.get(f"{API}/profiles", params={"code": code_of(username)}, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def show_to(client, auth, visibility) -> None:
    res = client.patch(f"{API}/users/me", json={"visibility": visibility}, headers=auth)
    assert res.status_code == 200 and res.json()["visibility"] == visibility


def hide(client, auth, playlist_id, is_hidden=True) -> None:  # noqa: F811
    res = client.patch(f"{API}/playlists/{playlist_id}", json={"is_hidden": is_hidden}, headers=auth)
    assert res.status_code == 200 and res.json()["is_hidden"] is is_hidden


def listed(client, auth, username, kind="playlist"):
    return client.get(f"{API}/profiles/playlists", params={"code": code_of(username), "kind": kind}, headers=auth)


def rate(session_factory, playlist_id, ratings, matches=5, doubt=60) -> None:  # noqa: F811
    with session_factory() as db:
        for track_id, rating in ratings.items():
            db.execute(
                update(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id == track_id)
                .values(elo_rating=rating, doubt=doubt, matches_played=matches, wins=matches, losses=0, draws=0)
            )
        refresh_figures(db)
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
        assert client.get(f"{API}/matchups/next?playlist_id={playlist_id}", headers=who).status_code == 404
        assert client.post(f"{url}/sync", headers=who).status_code == 404
        assert client.patch(url, json={"is_hidden": False}, headers=who).status_code == 404
        assert client.delete(url, headers=who).status_code == 404
        assert client.delete(f"{url}/tracks/101", headers=who).status_code == 404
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
                "code": code_of("lea"),
                "username": "lea",
                "avatar_design": None,
                "record_skin": None,
            }
            assert body == {"hidden": True, "user": user, "relation": "friends" if name == "max" else "none"}
            assert full.status_code == 403
    # One sees everything on one's own profile.
    assert [p["is_hidden"] for p in profile(client, auth, "lea")["playlists"]] == [is_hidden]


def test_roles(client, auth, people, playlist_id):  # noqa: F811
    for name, role in {"lea": "owner", "tom": "viewer"}.items():
        assert client.get(f"{API}/playlists/{playlist_id}", headers=people[name]).json()["role"] == role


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
        "code": code_of("lea"),
        "username": "lea",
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
        refresh_figures(db)
        db.commit()
    assert profile(client, people["zoe"], "lea")["favourites"] == [], "the playlist has barely started"

    rate(session_factory, playlist_id, {101: 900, 102: 1000, 103: 700, 104: 800})
    assert [t["track_id"] for t in profile(client, people["zoe"], "lea")["favourites"]] == [102, 101, 104, 103]
    [shown] = profile(client, people["zoe"], "lea")["playlists"]
    assert [t["track_id"] for t in shown["podium"]] == [102, 101, 104]


def test_relations(client, auth, people):
    assert profile(client, auth, "tom")["relation"] == "none"
    ask(client, auth, "tom")
    assert profile(client, auth, "tom")["relation"] == "sent"
    assert profile(client, people["tom"], "lea")["relation"] == "received"


def test_profiles_and_guests(client, auth, deezer):
    headers = guest(client)
    name = client.get(f"{API}/users/me", headers=headers).json()["username"]
    get = lambda who, username: client.get(f"{API}/profiles", params={"code": code_of(username)}, headers=who)  # noqa: E731
    assert get(headers, "lea").status_code == 403
    [sample] = client.get(f"{API}/playlists", headers=headers).json()
    url = f"{API}/playlists/{sample['playlist_id']}"
    assert client.get(url, headers=auth).status_code == 404, "the public playlist of a guest"
    assert client.patch(url, json={"title": "Mine"}, headers=headers).status_code == 200
    assert get(auth, name).status_code == 404
    assert get(auth, "nobody").status_code == 404


def test_a_profile_keeps_its_address_when_its_owner_changes_name(client, auth, people):
    code = code_of("tom")
    client.patch(f"{API}/users/me", json={"username": "Thomas"}, headers=people["tom"])
    assert client.get(f"{API}/profiles", params={"code": code}, headers=auth).json()["user"]["username"] == "Thomas"


def test_accepting_a_request_opens_a_profile_for_friends(client, auth, people):
    show_to(client, auth, "friends")
    ask(client, people["tom"], "lea")
    assert profile(client, people["tom"], "lea")["relation"] == "sent"
    ask(client, auth, "tom")
    assert profile(client, people["tom"], "lea")["hidden"] is False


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


# --- compatibility ---


def comparison(client, auth, username) -> dict | None:
    res = client.get(f"{API}/profiles/comparison", params={"code": code_of(username)}, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def test_compatibility(client, auth, people, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    lea = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    max_ = import_playlist(client, people["max"]).json()["playlist"]["playlist_id"]
    assert profile(client, people["max"], "lea")["compatibility"] is None, "nothing ranked yet"
    assert comparison(client, people["max"], "lea") is None

    rate(session_factory, lea, {i: 1000 - 100 * i for i in range(1, 9)}, matches=2, doubt=40)
    # The first stays first, and the second becomes last.
    rate(session_factory, max_, {1: 900, 2: 100, **{i: 1000 - 100 * i for i in range(3, 9)}}, matches=2, doubt=40)
    for viewer, other, places in (("max", "lea", (8, 2)), ("lea", "max", (2, 8))):
        body = profile(client, people[viewer], other)["compatibility"]
        assert 0.5 < body["score"] < 0.75
        assert (body["is_sure"], body["nb_tracks"]) == (False, 8)
        assert body["both_love"][0]["track"]["track_id"] == 1
        second = body["disagreements"][0]
        assert (second["track"]["track_id"], second["my_place"], second["their_place"]) == (2, *places)
        assert second["nb_compared"] == 8

        full = comparison(client, people[viewer], other)
        assert (full["score"], full["is_sure"]) == (body["score"], False)
        assert {t["track"]["track_id"] for t in full["tracks"]} == set(range(1, 9))
        assert full["only_i_love" if viewer == "lea" else "only_they_love"] == [2]
        assert full["disagreements"][0] == 2
        assert full["both_love"][0] == 1
        [ranking] = full["rankings"]
        assert {ranking["my_playlist_id"], ranking["their_playlist_id"]} == {lea, max_}
        assert (ranking["my_first"]["track_id"], ranking["their_first"]["track_id"]) == (1, 1)


def test_the_places_are_those_of_the_playlist_page(client, auth, people, deezer, session_factory):
    """Between equal ratings, the page keeps the order of Deezer, whatever the ids."""
    deezer.tracks = [deezer_track(i) for i in range(8, 0, -1)]
    ids = {name: import_playlist(client, people[name]).json()["playlist"]["playlist_id"] for name in ("lea", "max")}
    rate(session_factory, ids["lea"], dict.fromkeys(range(2, 9), 1000) | {1: 1100}, doubt=10)
    rate(session_factory, ids["max"], {i: 1000 + 50 * i for i in range(1, 9)}, doubt=10)
    tracks = client.get(f"{API}/playlists/{ids['lea']}/tracks", headers=auth).json()
    page = {row["track"]["track_id"]: place for place, row in enumerate(tracks, start=1)}
    compared = comparison(client, auth, "max")["tracks"]
    assert {t["track"]["track_id"]: t["my_place"] for t in compared} == page


def test_compatibility_does_not_reveal_a_hidden_playlist(client, auth, people, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(1, 9)]
    ids = {name: import_playlist(client, people[name]).json()["playlist"]["playlist_id"] for name in ("lea", "max")}
    for playlist in ids.values():
        rate(session_factory, playlist, {i: 1000 - 100 * i for i in range(1, 9)}, doubt=10)
    hide(client, auth, ids["lea"])
    assert profile(client, people["max"], "lea")["compatibility"] is None
    assert comparison(client, people["max"], "lea") is None
    assert profile(client, auth, "max")["compatibility"]["score"] > 0.6, "her own playlist can stay hidden"


def test_who_can_compare(client, auth, people):
    assert comparison(client, auth, "lea") is None, "with oneself"
    show_to(client, people["tom"], "private")
    res = client.get(f"{API}/profiles/comparison", params={"code": code_of("tom")}, headers=auth)
    assert res.status_code == 403


# --- strangers with the same taste ---


def similar(client, auth) -> dict[str, float]:
    res = client.get(f"{API}/friends/similar", headers=auth)
    assert res.status_code == 200, res.text
    return {p["username"]: p["compatibility"] for p in res.json()}


@pytest.fixture
def same_taste(client, people, deezer, session_factory) -> dict[str, int]:
    """Everyone ranks the same twelve songs in the same order, but Ann, who reverses it."""
    people["ann"] = sign_up(client, "ann")
    deezer.tracks = [deezer_track(i) for i in range(1, 13)]
    ids = {name: import_playlist(client, who).json()["playlist"]["playlist_id"] for name, who in people.items()}
    for name, playlist_id in ids.items():
        play(client, people[name], playlist_id)
        rate(
            session_factory, playlist_id, {i: 1000 + 100 * (i if name == "ann" else -i) for i in range(1, 13)}, doubt=10
        )
    return ids


def test_strangers_with_the_same_taste(client, people, same_taste):
    # Max is a friend, Zoe a friend of a friend, and Ann likes the opposite.
    assert similar(client, people["lea"]) == {"tom": pytest.approx(0.77, abs=0.03)}
    assert set(similar(client, people["tom"])) == {"lea", "max", "zoe"}
    ask(client, people["lea"], "tom")
    assert similar(client, people["lea"]) == {}, "asked already"


def test_nothing_hidden_makes_a_suggestion(client, people, same_taste):
    for visibility, expected in (("friends", set()), ("private", set()), ("public", {"tom"})):
        show_to(client, people["tom"], visibility)
        assert set(similar(client, people["lea"])) == expected, visibility
    hide(client, people["tom"], same_taste["tom"])
    assert similar(client, people["lea"]) == {}
    hide(client, people["tom"], same_taste["tom"], False)
    client.patch(f"{API}/users/me", json={"is_suggested": False}, headers=people["tom"])
    assert similar(client, people["lea"]) == {}


def test_a_few_songs_agree_by_luck(client, people, same_taste, session_factory):
    """Over five songs, nearly the same order says little."""
    with session_factory() as db:
        db.execute(update(PlaylistTrack).values(matches_played=0, wins=0, losses=0, draws=0))
        refresh_figures(db)
        db.commit()
    rate(session_factory, same_taste["lea"], {1: 500, 2: 400, 3: 300, 4: 200, 5: 100}, doubt=10)
    rate(session_factory, same_taste["tom"], {1: 200, 2: 500, 3: 400, 4: 300, 5: 100}, doubt=10)
    body = profile(client, people["lea"], "tom")["compatibility"]
    assert 0.5 < body["score"] < 0.6
    assert not body["is_sure"]
    assert similar(client, people["lea"]) == {}


def test_friends_have_the_score_of_their_profile(client, people, same_taste):
    lea, tom, ann = people["lea"], people["tom"], people["ann"]
    for friend in (tom, ann):
        befriend(client, lea, friend)

    def tastes() -> dict[str, float | None]:
        names = {f["user_id"]: f["username"] for f in client.get(f"{API}/friends", headers=lea).json()["friends"]}
        rows = client.get(f"{API}/friends/tastes", headers=lea).json()
        assert all(row["friends_since"] for row in rows)
        return {names[row["user_id"]]: row["compatibility"] for row in rows}

    friends = {f["user_id"]: f["username"] for f in client.get(f"{API}/friends", headers=lea).json()["friends"]}
    found = tastes()
    assert set(found) == {"max", "tom", "ann"}
    for name, score in found.items():
        assert score == pytest.approx(profile(client, lea, name)["compatibility"]["score"])
    assert found["tom"] > 0.5 > found["ann"]
    # What is worth saying of each: what brings us together, what sets us apart.
    said = {friends[row["user_id"]]: row for row in client.get(f"{API}/friends/tastes", headers=lea).json()}
    assert said["tom"]["both_love"] and said["tom"]["divides"] is None
    assert said["ann"]["both_love"] is None and said["ann"]["divides"]
    assert said["tom"]["nb_in_common"] == len(
        profile(client, lea, "tom")["playlists"] + profile(client, lea, "tom")["albums"]
    )
    for name, row in said.items():
        assert row["records"] == profile(client, lea, name)["records"]
    # What a friend hides, or closes, must not show through the score.
    hide(client, tom, same_taste["tom"])
    show_to(client, ann, "private")
    assert tastes() == {"max": found["max"], "tom": None, "ann": None}
    for row in client.get(f"{API}/friends/tastes", headers=lea).json():
        if friends[row["user_id"]] != "max":
            assert row["nb_in_common"] == 0 and not any(row["records"].values())
            assert row["both_love"] is row["divides"] is row["best_record"] is None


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
    for visibility, expected in (("private", {}), ("friends", {"zoe": 1}), ("public", {"zoe": 1})):
        show_to(client, people["zoe"], visibility)
        assert suggested(client, auth) == expected, visibility
    with session_factory() as db:
        db.execute(update(AppUser).where(AppUser.username == "zoe").values(is_active=False))
        db.commit()
    assert suggested(client, auth) == {}


# --- a closed profile, opened for a while ---


def open_for(client, auth, hours) -> dict:
    res = client.patch(f"{API}/users/me", json={"open_hours": hours}, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def is_open(client, auth, username) -> bool:
    return not profile(client, auth, username)["hidden"]


def test_a_closed_profile_opens_for_a_while_and_closes_by_itself(client, auth, session_factory):
    max_auth = sign_up(client, "max")
    show_to(client, auth, "private")
    assert not is_open(client, max_auth, "lea")
    me = open_for(client, auth, 24)
    assert me["visibility"] == "private", "the lasting choice stays"
    until = datetime.fromisoformat(me["open_until"])
    assert timedelta(hours=23) < until - datetime.now(UTC) <= timedelta(hours=24)
    assert is_open(client, max_auth, "lea")

    with session_factory() as db:
        db.execute(update(AppUser).where(AppUser.username == "lea").values(open_until=datetime.now(UTC)))
        db.commit()
    assert not is_open(client, max_auth, "lea")
    assert client.get(f"{API}/users/me", headers=auth).json()["open_until"] is None


def test_it_can_be_closed_sooner_or_replaced_by_a_lasting_choice(client, auth):
    max_auth = sign_up(client, "max")
    show_to(client, auth, "friends")
    open_for(client, auth, 24)
    assert open_for(client, auth, 0)["open_until"] is None
    assert not is_open(client, max_auth, "lea")
    open_for(client, auth, 24)
    show_to(client, auth, "private")
    assert not is_open(client, max_auth, "lea")
    assert client.patch(f"{API}/users/me", json={"open_hours": 1000}, headers=auth).status_code == 422
