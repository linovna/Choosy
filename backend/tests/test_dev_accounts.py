import pytest
from sqlalchemy import select
from test_api import API

from app.core.config import get_settings
from app.core.usernames import FIRST_WORDS
from app.models import AppUser


@pytest.fixture
def test_mode(monkeypatch):
    monkeypatch.setattr(get_settings(), "test_mode", True)


def sign_in(client, name="Alice"):
    return client.post(f"{API}/auth/test-login", json={"username": name})


def headers_of(client, name):
    res = sign_in(client, name)
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_without_the_test_mode_nobody_enters(client, deezer, session_factory):
    assert client.get(f"{API}/auth/demo").json()["test_accounts"] == []
    assert sign_in(client).status_code == 404
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == []


def test_the_test_accounts_are_ready_to_use(client, deezer, test_mode):
    assert client.get(f"{API}/auth/demo").json()["test_accounts"] == ["Alice", "Bob"]
    for name, other in (("Alice", "Bob"), ("Bob", "Alice")):
        headers = headers_of(client, name)
        me = client.get(f"{API}/users/me", headers=headers).json()
        assert (me["username"], me["is_guest"]) == (name, False)
        lists = client.get(f"{API}/playlists", headers=headers).json()
        assert {p["kind"] for p in lists} == {"album", "playlist"}
        assert any(p["nb_comparisons"] for p in lists)
        friends = client.get(f"{API}/friends", headers=headers).json()["friends"]
        assert [f["username"] for f in friends] == [other, "Chloe", "David", "Emma"]
        # Their duels are of the days before: the dose of today is whole.
        ranked = next(p for p in lists if p["nb_comparisons"])
        duel = client.get(f"{API}/matchups/next?playlist_id={ranked['playlist_id']}", headers=headers)
        assert duel.json()["dose_done"] is False
    for name in ("Nobody", "Chloe"):
        assert sign_in(client, name).status_code == 404, "no button, no way in"


def test_the_test_accounts_have_people_to_meet(client, deezer, test_mode):
    headers = headers_of(client, "Alice")

    def get(path):
        return client.get(f"{API}{path}", headers=headers).json()

    assert [p["username"] for p in get("/friends/suggestions")] == ["Felix"]
    for text, found in (("feli", ["Felix"]), ("grac", []), ("grace", ["Grace"])):
        assert [p["username"] for p in get(f"/friends/search?q={text}")] == found
    assert get("/albums/6575789")["nb_people"] == 5, "enough for the common scores"
    shared = [p for p in get("/playlists") if p["nb_members"]]
    assert len(shared) == 1
    members = get(f"/playlists/{shared[0]['playlist_id']}/members")
    assert [m["username"] for m in members] == ["David", "Alice", "Bob"]
    assert all(m["nb_comparisons"] for m in members)


def test_a_test_account_is_created_once_and_again_when_deleted(client, deezer, test_mode, session_factory):
    def ids():
        with session_factory() as db:
            return dict(db.execute(select(AppUser.username, AppUser.user_id)).all())

    headers_of(client, "Alice")
    before = ids()
    headers_of(client, "Bob")
    assert ids() == before
    res = client.request(
        "DELETE", f"{API}/users/me", json={"current_password": "password"}, headers=headers_of(client, "Alice")
    )
    assert res.status_code < 300, res.text
    headers = headers_of(client, "Alice")
    assert ids()["Bob"] == before["Bob"]
    assert len(client.get(f"{API}/friends", headers=headers).json()["friends"]) == 4
    assert any(p["nb_members"] for p in client.get(f"{API}/playlists", headers=headers).json()), "shared again"


def test_a_test_account_that_changed_its_address_leaves_room_for_another(client, deezer, test_mode):
    headers = headers_of(client, "Alice")
    change = {"email": "alice@example.com", "current_password": "password"}
    assert client.patch(f"{API}/users/me", json=change, headers=headers).status_code == 200
    me = client.get(f"{API}/users/me", headers=headers_of(client, "Alice")).json()
    assert me["username"].split()[0] in FIRST_WORDS


def test_without_deezer_no_half_made_account_remains(client, deezer, test_mode, session_factory):
    deezer.down = True
    assert sign_in(client).status_code == 502
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == []
    deezer.down = False
