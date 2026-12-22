import pytest
from conftest import code_of, sign_up
from sqlalchemy import select
from test_accounts import delete_account
from test_api import API, answer, import_playlist, play, ranking, refitted, undo

from app.core.names import closeness
from app.models import Comparison


def ask(client, auth, username):
    return client.post(f"{API}/friends", json={"code": code_of(username)}, headers=auth)


def my_id(client, auth) -> int:
    return client.get(f"{API}/users/me", headers=auth).json()["user_id"]


def names(client, auth) -> dict[str, list[str]]:
    body = client.get(f"{API}/friends", headers=auth).json()
    return {group: [u["username"] for u in people] for group, people in body.items()}


def add(client, auth, playlist_id, user_id):  # noqa: F811
    return client.post(f"{API}/playlists/{playlist_id}/members", json={"user_id": user_id}, headers=auth)


def members(client, auth, playlist_id) -> dict[str, dict]:  # noqa: F811
    res = client.get(f"{API}/playlists/{playlist_id}/members", headers=auth)
    assert res.status_code == 200, res.text
    return {m["username"]: m for m in res.json()}


@pytest.fixture
def max_auth(client) -> dict[str, str]:
    return sign_up(client, "max")


@pytest.fixture
def friends(client, auth, max_auth) -> None:
    ask(client, auth, "max")
    ask(client, max_auth, "lea")


@pytest.fixture
def shared(client, auth, max_auth, friends, playlist_id) -> int:  # noqa: F811
    """Lea's playlist, shared with Max."""
    assert add(client, auth, playlist_id, my_id(client, max_auth)).status_code == 200
    return playlist_id


# --- search ---


def found(client, auth, text) -> list[str]:
    res = client.get(f"{API}/friends/search", params={"q": text}, headers=auth)
    assert res.status_code == 200, res.text
    return [p["username"] for p in res.json()]


@pytest.mark.parametrize(
    ("typed", "name", "expected"),
    [
        ("max", "max", 0),
        ("ma", "max", 1),
        ("dup", "max dupont", 2),
        ("upon", "max dupont", 3),
        ("mxa", "max", None),
        ("dupint", "dupont", 4),
        ("duppont", "dupont", 4),
        ("dpont", "dupont", 4),
        ("duopnt", "dupont", 4),
        ("marc", "dupont", None),
        ("dupontel", "dupont", None),
    ],
)
def test_closeness_of_names(typed, name, expected):
    assert closeness(typed, name) == expected


def test_people_are_found_by_a_close_name_without_asking_them(client, auth, max_auth):
    sign_up(client, "Maxime")
    sign_up(client, "Élodie")
    assert found(client, auth, "ma") == ["max", "Maxime"]
    assert found(client, auth, "max") == ["max", "Maxime"]
    assert found(client, auth, "elo") == ["Élodie"]
    assert found(client, auth, "maxmie") == ["Maxime"]
    assert found(client, auth, "lea") == [], "not oneself"
    assert found(client, auth, "  ") == []
    assert names(client, auth)["sent"] == []


@pytest.mark.parametrize("choice", [{"is_suggested": False}, {"visibility": "private"}])
def test_discreet_people_only_answer_to_their_exact_name(client, auth, max_auth, choice):
    client.patch(f"{API}/users/me", json=choice, headers=max_auth)
    assert found(client, auth, "ma") == []
    assert found(client, auth, "MAX") == ["max"]
    ask(client, auth, "max")
    ask(client, max_auth, "lea")
    assert found(client, auth, "ma") == ["max"], "a friend is always found"


# --- friends ---


def test_a_request_is_accepted(client, auth, max_auth):
    assert ask(client, auth, "max").status_code == 200
    assert names(client, auth) == {"friends": [], "received": [], "sent": ["max"]}
    assert names(client, max_auth) == {"friends": [], "received": ["lea"], "sent": []}

    lea, max_ = my_id(client, auth), my_id(client, max_auth)
    assert client.post(f"{API}/friends/{max_}/accept", headers=auth).status_code == 404, "not yours to accept"
    assert client.post(f"{API}/friends/{lea}/accept", headers=max_auth).status_code == 200
    for who, friend in ((auth, "max"), (max_auth, "lea")):
        assert names(client, who) == {"friends": [friend], "received": [], "sent": []}


def test_asking_someone_who_already_asked_accepts(client, auth, max_auth):
    ask(client, max_auth, "lea")
    ask(client, auth, "max")
    assert names(client, auth)["friends"] == ["max"]
    assert ask(client, auth, "max").status_code == 409


def test_requests_that_make_no_sense(client, auth, max_auth, deezer):
    assert ask(client, auth, "lea").status_code == 400
    assert ask(client, auth, "nobody").status_code == 404
    assert ask(client, auth, "max").status_code == 200
    assert ask(client, auth, "max").status_code == 409

    guest = {"Authorization": f"Bearer {client.post(f'{API}/auth/demo').json()['access_token']}"}
    guest_name = client.get(f"{API}/users/me", headers=guest).json()["username"]
    assert ask(client, guest, "lea").status_code == 403
    assert ask(client, auth, guest_name).status_code == 404


def test_either_side_can_end_it(client, auth, max_auth, friends):
    assert client.delete(f"{API}/friends/{my_id(client, auth)}", headers=max_auth).status_code == 200
    assert names(client, auth)["friends"] == []
    assert client.delete(f"{API}/friends/{my_id(client, auth)}", headers=max_auth).status_code == 404


def test_emails_stay_private(client, auth, max_auth, shared):
    for path in (
        "/friends",
        "/playlists",
        f"/playlists/{shared}",
        f"/playlists/{shared}/members",
        f"/profiles?code={code_of('lea')}",
    ):
        assert "@" not in client.get(f"{API}{path}", headers=max_auth).text, path


# --- shared playlists ---


def test_only_friends_can_be_added(client, auth, max_auth, playlist_id):  # noqa: F811
    max_ = my_id(client, max_auth)
    assert add(client, auth, playlist_id, max_).status_code == 403
    ask(client, auth, "max")
    assert add(client, auth, playlist_id, max_).status_code == 403, "not accepted yet"
    ask(client, max_auth, "lea")
    assert add(client, auth, playlist_id, max_).status_code == 200
    assert add(client, auth, playlist_id, max_).status_code == 409


def test_everyone_moves_the_same_ratings(client, auth, max_auth, shared, session_factory):
    play(client, auth, shared)
    play(client, max_auth, shared)
    play(client, max_auth, shared)
    assert ranking(client, auth, shared) == ranking(client, max_auth, shared)
    for who in (auth, max_auth):
        [playlist] = client.get(f"{API}/playlists", headers=who).json()
        assert (playlist["owner"]["username"], playlist["nb_members"], playlist["nb_comparisons"]) == ("lea", 1, 3)
    people = members(client, max_auth, shared)
    assert list(people) == ["lea", "max"]
    assert [(m["is_owner"], m["nb_comparisons"]) for m in people.values()] == [(True, 1), (False, 2)]

    expected = refitted(session_factory)
    for track_id, row in ranking(client, auth, shared).items():
        assert row["elo_rating"] == pytest.approx(expected[track_id], abs=25)


def test_undoing_a_duel_of_a_shared_playlist(client, auth, max_auth, shared):
    mine = answer(client, auth, shared, 101, 102)
    assert undo(client, max_auth, mine) == 404, "someone else's duel"

    theirs = answer(client, max_auth, shared, 102, 103)
    before = ranking(client, auth, shared)
    assert undo(client, auth, mine) == 200, "whatever the others played since"
    after = ranking(client, auth, shared)
    assert (after[101]["matches_played"], after[102]["matches_played"]) == (0, 1)
    assert after != before
    assert undo(client, max_auth, theirs) == 200


def test_what_a_member_can_do(client, auth, max_auth, shared):
    url = f"{API}/playlists/{shared}"
    assert client.get(f"{API}/tracks/101/preview", headers=max_auth).status_code == 200
    assert client.get(f"{url}/tracks", headers=max_auth).status_code == 200
    assert client.post(f"{url}/sync", headers=max_auth).status_code == 403
    assert client.delete(f"{url}/tracks/101", headers=max_auth).status_code == 403

    lea, max_ = my_id(client, auth), my_id(client, max_auth)
    assert client.patch(url, json={"title": "Mine"}, headers=max_auth).status_code == 403
    assert client.delete(url, headers=max_auth).status_code == 403
    assert add(client, max_auth, shared, lea).status_code == 403
    assert client.delete(f"{url}/members/{lea}", headers=max_auth).status_code == 403
    assert client.delete(f"{url}/members/{max_}", headers=max_auth).status_code == 200, "leaving"


@pytest.mark.parametrize("who_removes", ["owner", "member"])
def test_someone_who_left_sees_nothing_but_their_duels_count(client, auth, max_auth, shared, who_removes):
    client.patch(f"{API}/playlists/{shared}", json={"is_hidden": True}, headers=auth)
    play(client, max_auth, shared)
    url = f"{API}/playlists/{shared}/members/{my_id(client, max_auth)}"
    assert client.delete(url, headers=auth if who_removes == "owner" else max_auth).status_code == 200

    assert client.get(f"{API}/playlists", headers=max_auth).json() == []
    for path in (f"playlists/{shared}", f"playlists/{shared}/members", f"matchups/next?playlist_id={shared}"):
        assert client.get(f"{API}/{path}", headers=max_auth).status_code == 404
    assert client.get(f"{API}/tracks/101/preview", headers=max_auth).status_code == 404
    assert client.get(f"{API}/playlists/{shared}", headers=auth).json()["nb_comparisons"] == 1


def test_strangers_do_not_see_the_members(client, shared):
    assert client.get(f"{API}/playlists/{shared}/members", headers=sign_up(client, "zoe")).status_code == 404


def test_the_owner_cannot_leave(client, auth, shared):
    assert client.delete(f"{API}/playlists/{shared}/members/{my_id(client, auth)}", headers=auth).status_code == 404


def test_ending_a_friendship_keeps_the_shared_playlist(client, auth, max_auth, shared):
    client.delete(f"{API}/friends/{my_id(client, max_auth)}", headers=auth)
    assert client.get(f"{API}/playlists/{shared}", headers=max_auth).status_code == 200


def test_starting_over_keeps_the_members(client, auth, max_auth, shared):
    play(client, max_auth, shared)
    fresh = import_playlist(client, auth, overwrite=True).json()["playlist"]
    assert (fresh["nb_comparisons"], fresh["nb_members"]) == (0, 1)
    assert client.get(f"{API}/playlists/{fresh['playlist_id']}", headers=max_auth).status_code == 200


def test_a_member_can_also_have_a_personal_copy(client, auth, max_auth, shared):
    own = import_playlist(client, max_auth).json()
    assert own["status"] == "imported"
    play(client, max_auth, own["playlist"]["playlist_id"])
    assert client.get(f"{API}/playlists/{shared}", headers=auth).json()["nb_comparisons"] == 0
    assert len(client.get(f"{API}/playlists", headers=max_auth).json()) == 2


def test_duels_outlive_the_account_that_played_them(client, auth, max_auth, shared, session_factory):
    play(client, max_auth, shared)
    assert delete_account(client, max_auth).status_code == 204
    with session_factory() as db:
        [duel] = db.scalars(select(Comparison)).all()
        assert duel.user_id is None
        assert duel.voice_id is not None, "still one voice in the ratings"
    assert list(members(client, auth, shared)) == ["lea"]
    assert names(client, auth)["friends"] == []


def test_a_playlist_goes_with_the_account_of_its_owner(client, auth, max_auth, shared, session_factory):
    play(client, auth, shared)
    play(client, max_auth, shared)
    kept = import_playlist(client, max_auth).json()["playlist"]["playlist_id"]
    assert delete_account(client, auth).status_code == 204
    assert [p["playlist_id"] for p in client.get(f"{API}/playlists", headers=max_auth).json()] == [kept]
    assert names(client, max_auth)["friends"] == []
    with session_factory() as db:
        assert db.scalars(select(Comparison)).all() == []


def own_ranking(client, auth, playlist_id, member_auth) -> list[dict]:
    url = f"{API}/playlists/{playlist_id}/members/{my_id(client, member_auth)}/tracks"
    res = client.get(url, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def test_each_person_has_a_ranking_of_their_own(client, auth, max_auth, shared):
    for _ in range(3):
        answer(client, auth, shared, 101, 102)
        answer(client, max_auth, shared, 102, 101)
    answer(client, max_auth, shared, 103, 101, "S")
    before = ranking(client, auth, shared)

    for viewer in (auth, max_auth):
        leas, maxs = (own_ranking(client, viewer, shared, who) for who in (auth, max_auth))
        assert (leas[0]["track"]["track_id"], maxs[0]["track"]["track_id"]) == (101, 102)
        assert (leas[0]["matches_played"], leas[0]["wins"], leas[0]["losses"]) == (3, 3, 0), "theirs only"
        assert leas[0]["elo_rating"] > before[101]["elo_rating"]
        assert len(leas) == len(maxs) == len(before)
    assert ranking(client, auth, shared) == before, "looking changes nothing"


def test_the_ranking_of_each_person_is_for_those_who_rank_it(client, auth, max_auth, shared):
    play(client, max_auth, shared)
    zoe = sign_up(client, "zoe")
    url = f"{API}/playlists/{shared}/members"
    assert client.get(f"{API}/playlists/{shared}", headers=zoe).status_code == 200, "the common one is public"
    assert client.get(f"{url}/{my_id(client, max_auth)}/tracks", headers=zoe).status_code == 404
    assert client.get(f"{url}/{my_id(client, zoe)}/tracks", headers=auth).status_code == 404, "does not rank it"
    client.delete(f"{url}/{my_id(client, max_auth)}", headers=max_auth)
    assert client.get(f"{url}/{my_id(client, max_auth)}/tracks", headers=auth).status_code == 404, "left"
