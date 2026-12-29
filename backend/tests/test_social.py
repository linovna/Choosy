import pytest
from conftest import code_of, sign_up
from sqlalchemy import select
from test_accounts import delete_account
from test_api import API, import_playlist, play

from app.core.names import closenesses
from app.models import Comparison


def ask(client, auth, username):
    return client.post(f"{API}/friends", json={"code": code_of(username)}, headers=auth)


def my_id(client, auth) -> int:
    return client.get(f"{API}/users/me", headers=auth).json()["user_id"]


def names(client, auth) -> dict[str, list[str]]:
    body = client.get(f"{API}/friends", headers=auth).json()
    return {group: [u["username"] for u in people] for group, people in body.items()}


@pytest.fixture
def max_auth(client) -> dict[str, str]:
    return sign_up(client, "max")


@pytest.fixture
def friends(client, auth, max_auth) -> None:
    ask(client, auth, "max")
    ask(client, max_auth, "lea")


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
        ("elo", "Élodie", 1),
        ("bob", "Le_Bob", 2),
        ("elo", "é", None),
    ],
)
def test_closeness_of_names(typed, name, expected):
    assert closenesses(typed, [name]) == [expected]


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

    guest = {"Authorization": f"Bearer {client.post(f'{API}/auth/demo').json()['access_token']}"}
    guest_name = client.get(f"{API}/users/me", headers=guest).json()["username"]
    assert ask(client, guest, "lea").status_code == 403
    assert ask(client, auth, guest_name).status_code == 404


def test_either_side_can_end_it(client, auth, max_auth, friends):
    assert client.delete(f"{API}/friends/{my_id(client, auth)}", headers=max_auth).status_code == 200
    assert names(client, auth)["friends"] == []
    assert client.delete(f"{API}/friends/{my_id(client, auth)}", headers=max_auth).status_code == 404


def test_emails_stay_private(client, auth, max_auth, friends, playlist_id):  # noqa: F811
    for path in (
        "/friends",
        "/playlists",
        f"/playlists/{playlist_id}",
        f"/profiles?code={code_of('lea')}",
    ):
        assert "@" not in client.get(f"{API}{path}", headers=max_auth).text, path


def test_nobody_plays_in_the_ranking_of_a_friend(client, auth, max_auth, friends, playlist_id):  # noqa: F811
    body = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A"}
    assert client.post(f"{API}/matchups/result", json=body, headers=max_auth).status_code == 404
    theirs = import_playlist(client, max_auth).json()["playlist"]["playlist_id"]
    play(client, max_auth, theirs)
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_comparisons"] == 0


def test_a_playlist_goes_with_the_account_of_its_owner(
    client,
    auth,
    max_auth,
    friends,
    playlist_id,  # noqa: F811
    session_factory,
):
    play(client, auth, playlist_id)
    kept = import_playlist(client, max_auth).json()["playlist"]["playlist_id"]
    assert delete_account(client, auth).status_code == 204
    assert [p["playlist_id"] for p in client.get(f"{API}/playlists", headers=max_auth).json()] == [kept]
    assert names(client, max_auth)["friends"] == []
    with session_factory() as db:
        assert db.scalars(select(Comparison)).all() == []
