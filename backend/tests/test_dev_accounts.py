import pytest
from conftest import code_of, deezer_track, fake_deezer
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker
from test_api import API

from app.core.config import get_settings
from app.db import session
from app.models import AppUser


@pytest.fixture
def test_mode(monkeypatch):
    monkeypatch.setattr(get_settings(), "test_mode", True)


@pytest.fixture
def deezer(deezer, monkeypatch):
    return with_long_lists(deezer, monkeypatch)


def with_long_lists(deezer, monkeypatch):
    """Albums and playlists that have nothing in common, and are long enough to compare people."""

    def tracks(source_id):
        return [deezer_track(source_id * 10 + i) for i in range(8)]

    def album(album_id):
        return {**get_album(album_id), "artist": {"name": f"Artist {album_id}"}, "tracks": {"data": tracks(album_id)}}

    get_album = deezer.get_album
    monkeypatch.setattr(deezer, "get_album", album)
    monkeypatch.setattr(deezer, "get_tracks", tracks)
    return deezer


@pytest.fixture(scope="session")
def filled(engine, empty_tables, visitor) -> bytes | None:
    """The database once Alice came in, which creates all the accounts and their seven hundred duels: once is enough."""
    if empty_tables is None:
        return None
    connection = engine.raw_connection().driver_connection
    connection.deserialize(empty_tables)
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(session, "SessionLocal", sessionmaker(bind=engine, autoflush=False))
        patch.setattr(get_settings(), "test_mode", True)
        with_long_lists(fake_deezer(patch), patch)
        headers_of(visitor, "Alice")
    return connection.serialize()


@pytest.fixture
def accounts(client, deezer, test_mode, engine, filled) -> None:
    if filled is None:
        headers_of(client, "Alice")
    else:
        engine.raw_connection().driver_connection.deserialize(filled)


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


def test_the_test_accounts_are_ready_to_use(client, accounts):
    assert client.get(f"{API}/auth/demo").json()["test_accounts"] == ["Alice", "Bob"]
    for name, nb_friends in (("Alice", 12), ("Bob", 5)):
        headers = headers_of(client, name)
        me = client.get(f"{API}/users/me", headers=headers).json()
        assert (me["username"], me["is_guest"]) == (name, False)
        lists = client.get(f"{API}/playlists", headers=headers).json()
        assert {p["kind"] for p in lists} == {"album", "playlist"}
        assert any(p["nb_comparisons"] for p in lists)
        friends = client.get(f"{API}/friends", headers=headers).json()["friends"]
        assert len(friends) == nb_friends
        # Their duels are of the days before: the dose of today is whole.
        ranked = next(p for p in lists if p["nb_comparisons"])
        duel = client.get(f"{API}/matchups/next?playlist_id={ranked['playlist_id']}", headers=headers)
        assert duel.json()["dose_done"] is False
    for name in ("Nobody", "Chloe"):
        assert sign_in(client, name).status_code == 404, "no button, no way in"


def test_the_test_accounts_have_people_to_meet(client, accounts):
    headers = headers_of(client, "Alice")

    def get(path):
        return client.get(f"{API}{path}", headers=headers).json()

    assert [p["username"] for p in get("/friends/suggestions")] == ["Felix", "Sacha"]
    assert [p["username"] for p in get("/friends/similar")] == ["Oscar", "Tess"]
    friends = get("/friends")
    assert [p["username"] for p in friends["received"]] == ["Quentin", "Paola"]
    assert [p["username"] for p in friends["sent"]] == ["Rose"]
    for text, found in (("feli", ["Felix"]), ("grac", []), ("grace", ["Grace"])):
        assert [p["username"] for p in get(f"/friends/search?q={text}")] == found
    assert get("/albums/6575789")["nb_people"] >= 5, "enough for the common scores"
    assert get("/albums/1262014")["nb_people"] < 5, "not enough"
    ours = get("/friends/together?kind=album&deezer_id=7654077")
    assert ours["people"] == [], "only one of her friends ranks Illmatic"
    ours = get("/friends/together?kind=album&deezer_id=182811182")
    assert [p["username"] for p in ours["people"]][0] == "Alice" and len(ours["people"]) == 3


def test_alice_has_every_record_and_bob_a_collection_to_open(client, accounts):
    def skins(name):
        shown = client.get(f"{API}/skins", headers=headers_of(client, name)).json()
        return {s["name"] for s in shown if s["is_earned"]}, {s["name"] for s in shown if s.get("is_new")}

    headers = headers_of(client, "Alice")
    records = client.get(f"{API}/profiles?code={code_of('Alice')}", headers=headers).json()["records"]
    assert records == {"diamond": 1, "platinum": 2, "gold": 5}
    assert client.get(f"{API}/final", headers=headers).json()["is_decided"]
    earned, new = skins("Alice")
    assert earned >= {"gem", "glass", "doughnut", "cherries"}
    assert new == {"cup"}, "the final was played after the last visit"
    earned, new = skins("Bob")
    assert new == earned - {"classic", "eyes"}
    final = client.get(f"{API}/final", headers=headers_of(client, "Bob")).json()
    assert (final["rankings_needed"], final["is_decided"]) == (0, False), "ready to play"


def test_the_friends_of_alice_have_every_degree_of_compatibility(client, accounts):
    headers = headers_of(client, "Alice")

    def score(name):
        comparison = client.get(f"{API}/profiles/comparison?code={code_of(name)}", headers=headers).json()
        return comparison and comparison["score"]

    assert score("Chloe") > score("David") > score("Emma") > score("Bob")
    assert score("Chloe") > 0.72
    assert score("Bob") < 0.42
    assert score("Jules") is None, "ranked nothing"
    assert score("Marius") is None, "nothing in common"


def test_a_test_account_is_created_once_and_again_when_deleted(client, accounts, session_factory):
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
    assert len(client.get(f"{API}/friends", headers=headers).json()["friends"]) == 12


def test_a_test_account_that_changed_its_address_leaves_room_for_another(client, accounts):
    headers = headers_of(client, "Alice")
    change = {"email": "alice@example.com", "current_password": "password"}
    assert client.patch(f"{API}/users/me", json=change, headers=headers).status_code == 200
    again = client.get(f"{API}/users/me", headers=headers_of(client, "Alice")).json()
    assert again["username"] == "Alice"
    assert again["code"] != client.get(f"{API}/users/me", headers=headers).json()["code"]


def test_without_deezer_no_half_made_account_remains(client, deezer, test_mode, session_factory):
    deezer.down = True
    assert sign_in(client).status_code == 502
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == []
    deezer.down = False
