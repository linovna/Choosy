from datetime import UTC, datetime, timedelta

import pytest
from conftest import sign_up
from sqlalchemy import select, update
from test_api import API, guest, import_playlist
from test_covers import picture

from app.core import security
from app.core.config import get_settings
from app.models import AppUser, RateLimit, UserPhoto
from app.services.demo_service import clean_up
from app.services.rate_limit_service import visitor_key

PASSWORD = "password123"


def register(client, **changes):
    account = {"email": "nina@example.com", "password": PASSWORD}
    return client.post(f"{API}/auth/register", json=account | changes)


def login(client, password, email="lea@example.com"):
    return client.post(f"{API}/auth/login", json={"email": email, "password": password})


def delete_account(client, auth, password=PASSWORD):
    return client.request("DELETE", f"{API}/users/me", json={"current_password": password}, headers=auth)


@pytest.mark.parametrize("name", ["", "   ", "a​b", "a\x00b", "a‮b", "x" * 21])
def test_usernames_nobody_could_read_are_refused(client, auth, name):
    assert client.patch(f"{API}/users/me", json={"username": name}, headers=auth).status_code == 422


def test_two_people_can_have_the_same_name(client, auth):
    other = sign_up(client, "max")
    assert client.patch(f"{API}/users/me", json={"username": " ｌｅａ "}, headers=other).json()["username"] == "lea"
    me, namesake = (client.get(f"{API}/users/me", headers=who).json() for who in (auth, other))
    assert me["code"] != namesake["code"]
    tom = sign_up(client, "tom")
    found = client.get(f"{API}/friends/search?q=lea", headers=tom).json()
    assert {p["code"] for p in found} == {me["code"], namesake["code"]}
    asked = client.post(f"{API}/friends", json={"code": namesake["code"]}, headers=tom).json()["sent"]
    assert [p["user_id"] for p in asked] == [namesake["user_id"]]
    assert client.get(f"{API}/profiles?code={me['code']}", headers=tom).json()["relation"] == "none"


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
    assert client.get(f"{API}/users/me", headers=auth).status_code == 401
    assert client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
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


def test_deleting_the_account_leaves_nothing(client, auth, session_factory):
    assert client.put(f"{API}/users/me/photo", content=picture(), headers=auth).status_code == 200
    assert delete_account(client, auth).status_code == 204
    assert client.get(f"{API}/users/me", headers=auth).status_code == 401
    assert login(client, PASSWORD).status_code == 401
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == db.scalars(select(UserPhoto)).all() == []
    sign_up(client, "lea")


def test_deleting_the_account_takes_the_password(client, auth, deezer):
    refused = delete_account(client, auth, "wrong")
    assert (refused.status_code, refused.json()["detail"]) == (403, "The current password is wrong")
    assert delete_account(client, guest(client)).status_code == 403
    assert client.get(f"{API}/users/me", headers=auth).status_code == 200


def test_attempts_to_delete_the_account_are_limited(client, auth):
    assert [delete_account(client, auth, "wrong").status_code for _ in range(21)] == [403] * 20 + [429]


def test_an_address_is_checked_before_the_password(client, auth):
    def check(email):
        return client.post(f"{API}/auth/email-check", json={"email": email}).status_code

    assert check("nina@example.com") == 204
    assert check("Lea@Example.com") == 409, "taken, whatever its case"
    assert check("nina@example") == 422
    assert [check("nina@example.com") for _ in range(28)][-1] == 429


def test_attempts_to_sign_in_are_limited(client, auth, session_factory):
    codes = [login(client, "wrong").status_code for _ in range(20)]
    assert codes == [401] * 20
    refused = login(client, PASSWORD)
    assert (refused.status_code, refused.headers["Retry-After"]) == (429, "60")
    assert client.get(f"{API}/users/me", headers=auth).status_code == 200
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
    codes = [import_playlist(client, auth).status_code for _ in range(31)]
    assert codes == [200] * 30 + [429]
    assert import_playlist(client, sign_up(client, "max")).status_code == 200


def later(monkeypatch) -> None:
    """As if the tokens were given days ago."""
    monkeypatch.setattr(security, "RENEWED_AFTER", timedelta(days=-1))


def test_a_session_in_use_never_ends(client, auth, monkeypatch):
    me = f"{API}/users/me"
    assert "x-new-token" not in client.get(me, headers=auth).headers
    later(monkeypatch)
    new = client.get(me, headers=auth).headers["x-new-token"]
    assert client.get(me, headers={"Authorization": f"Bearer {new}"}).status_code == 200


def test_a_guest_of_the_phone_is_kept_as_long_as_they_come(client, monkeypatch, session_factory):
    visitor = client.post(f"{API}/auth/guest").json()["access_token"]
    auth = {"Authorization": f"Bearer {visitor}"}
    assert client.get(f"{API}/playlists", headers=auth).json() == []

    def passes(days: int) -> bool:
        """Whether the guest is still there `days` after the last visit, long after the arrival."""
        with session_factory() as db:
            ago = datetime.now(UTC) - timedelta(days=days)
            db.execute(update(AppUser).values(created_at=ago - timedelta(days=300), last_login_at=ago))
            db.commit()
            clean_up(db)
        return client.get(f"{API}/users/me", headers=auth).status_code == 200

    assert passes(40)
    later(monkeypatch)
    assert "x-new-token" in client.get(f"{API}/users/me", headers=auth).headers
    with session_factory() as db:
        assert db.scalar(select(AppUser.last_login_at)).replace(tzinfo=UTC) > datetime.now(UTC) - timedelta(hours=1)
    assert not passes(61)


def test_a_guest_of_the_site_is_not_renewed(client, deezer, monkeypatch):
    later(monkeypatch)
    assert "x-new-token" not in client.get(f"{API}/users/me", headers=guest(client)).headers
