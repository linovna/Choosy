import pytest
from conftest import sign_up
from sqlalchemy import select, update
from test_api import API, NEW_ACCOUNT, guest, import_playlist

from app.core.config import get_settings
from app.models import AppUser, RateLimit
from app.services.rate_limit_service import visitor_key

PASSWORD = "password123"


def register(client, **changes):
    account = {"username": "nina", "email": "nina@example.com", "password": PASSWORD}
    return client.post(f"{API}/auth/register", json=account | changes)


def login(client, password, email="lea@example.com"):
    return client.post(f"{API}/auth/login", json={"email": email, "password": password})


def test_signing_up_signs_in(client):
    headers = {"Authorization": f"Bearer {register(client).json()['access_token']}"}
    assert client.get(f"{API}/auth/me", headers=headers).json()["username"] == "nina"


@pytest.mark.parametrize("name", ["", "   ", "a​b", "a\x00b", "a‮b", "x" * 51])
def test_usernames_nobody_could_read_are_refused(client, auth, name):
    assert register(client, username=name).status_code == 422
    assert client.patch(f"{API}/users/me", json={"username": name}, headers=auth).status_code == 422


@pytest.mark.parametrize("name", ["Lea", " lea ", "ｌｅａ"])
def test_two_usernames_cannot_look_the_same(client, auth, deezer, name):
    assert register(client, username=name).status_code == 409
    assert (
        client.post(f"{API}/auth/convert", json=NEW_ACCOUNT | {"username": name}, headers=guest(client)).status_code
        == 409
    )
    other = sign_up(client, "max")
    assert client.patch(f"{API}/users/me", json={"username": name}, headers=other).status_code == 409


def test_a_username_is_found_whatever_its_case(client, auth):
    other = sign_up(client, "max")
    assert client.patch(f"{API}/users/me", json={"username": "LEA"}, headers=auth).json()["username"] == "LEA"
    assert client.get(f"{API}/profiles?username=lea", headers=other).json()["user"]["username"] == "LEA"
    assert client.post(f"{API}/friends", json={"username": "Lea"}, headers=other).status_code < 300


def test_an_error_never_repeats_what_was_sent(client):
    res = register(client, password="hunter2")
    assert res.status_code == 422
    assert "hunter2" not in res.text
    assert res.json()["errors"][0]["msg"] == "The password needs 8 characters or more"


def test_a_password_is_never_cut_silently(client):
    assert register(client, password="é" * 37).status_code == 422
    assert register(client, password="é" * 36).status_code == 201


def test_changing_the_password_ends_the_other_sessions(client, auth):
    url = f"{API}/users/me/password"
    new = {"current_password": PASSWORD, "new_password": "another-password"}
    assert client.post(url, json=new | {"current_password": "wrong"}, headers=auth).status_code == 403
    token = client.post(url, json=new, headers=auth).json()["access_token"]
    assert client.get(f"{API}/auth/me", headers=auth).status_code == 401
    assert client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert login(client, PASSWORD).status_code == 401
    assert login(client, "another-password").status_code == 200


def test_changing_the_email_takes_the_password(client, auth):
    url = f"{API}/users/me"
    assert client.patch(url, json={"email": "new@example.com"}, headers=auth).status_code == 403
    assert (
        client.patch(url, json={"email": "new@example.com", "current_password": "wrong"}, headers=auth).status_code
        == 403
    )
    assert client.patch(url, json={"email": "Lea@example.com"}, headers=auth).status_code == 200, "the same"
    changed = client.patch(url, json={"email": "new@example.com", "current_password": PASSWORD}, headers=auth)
    assert changed.json()["email"] == "new@example.com"


def test_a_guest_has_no_password_to_change(client, deezer):
    body = {"current_password": PASSWORD, "new_password": PASSWORD}
    assert client.post(f"{API}/users/me/password", json=body, headers=guest(client)).status_code == 403


def test_attempts_to_sign_in_are_limited(client, auth, session_factory):
    codes = [login(client, "wrong").status_code for _ in range(20)]
    assert codes == [401] * 19 + [429], "the fixture signed in once"
    refused = login(client, PASSWORD)
    assert (refused.status_code, refused.headers["Retry-After"]) == (429, "60")
    assert client.get(f"{API}/auth/me", headers=auth).status_code == 200
    with session_factory() as db:
        assert all("testclient" not in key for key in db.scalars(select(RateLimit.key)))
        db.execute(update(RateLimit).values(started_at=db.scalar(select(AppUser.created_at)).replace(year=2020)))
        db.commit()
    assert login(client, PASSWORD).status_code == 200


def test_looking_at_the_demo_is_not_limited(client):
    assert {client.get(f"{API}/auth/demo").status_code for _ in range(30)} == {200}


def test_the_address_comes_from_the_proxy_in_production_only(client, monkeypatch):
    def attempt(address):
        res = client.post(
            f"{API}/auth/login", json={"email": "a@example.com", "password": "x"}, headers={"X-Real-IP": address}
        )
        return res.status_code

    assert [attempt(f"203.0.113.{i}") for i in range(21)][-1] == 429
    monkeypatch.setattr(get_settings(), "app_env", "production")
    assert attempt("203.0.113.1") == 401


def test_one_ipv6_home_is_one_visitor():
    assert visitor_key("2001:db8:1:2::1") == visitor_key("2001:db8:1:2:ffff::9")
    assert visitor_key("2001:db8:1:2::1") != visitor_key("2001:db8:1:3::1")


def test_imports_are_limited_by_person(client, auth, deezer):
    codes = [import_playlist(client, auth).status_code for _ in range(21)]
    assert codes == [200] * 20 + [429]
    assert import_playlist(client, sign_up(client, "max")).status_code == 200
