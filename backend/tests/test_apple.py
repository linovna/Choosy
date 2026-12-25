"""Signing in with Apple: docs/social-rules.md. Its tokens are signed here by a key of the tests."""

import hashlib
import json
import time
from urllib.parse import parse_qsl

import httpx
import jwt
import pytest
from conftest import sign_up
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from sqlalchemy import func, select, update
from test_accounts import PASSWORD
from test_api import API, answer
from test_guest_comes_along import import_as, music, phone  # noqa: F401  (phone is a fixture)

from app.models import AppleAccount, AppUser
from app.services import apple_service

NONCE = "what this phone asked"
LEA = "lea@example.com"
APPLE_KEY, OTHER_KEY = (rsa.generate_private_key(65537, 2048) for _ in range(2))
OUR_KEY = ec.generate_private_key(ec.SECP256R1())


class Apple:
    def __init__(self) -> None:
        self.keys = {"one": APPLE_KEY}
        self.is_down = False
        self.key_reads = 0
        self.asked: list[tuple[str, dict[str, str]]] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        if self.is_down:
            raise httpx.ConnectError("down")
        path = request.url.path.removeprefix("/auth/")
        if path == "keys":
            self.key_reads += 1
            as_jwk = jwt.algorithms.RSAAlgorithm.to_jwk
            keys = [json.loads(as_jwk(key.public_key())) | {"kid": kid} for kid, key in self.keys.items()]
            return httpx.Response(200, json={"keys": keys})
        self.asked.append((path, dict(parse_qsl(request.content.decode()))))
        return httpx.Response(200, json={"refresh_token": f"kept-{len(self.asked)}"} if path == "token" else None)


@pytest.fixture
def options(monkeypatch):
    def change(**values) -> None:
        settings = apple_service.get_settings().model_copy(update=values)
        monkeypatch.setattr(apple_service, "get_settings", lambda: settings)

    return change


@pytest.fixture
def apple(monkeypatch) -> Apple:
    apple = Apple()
    monkeypatch.setattr(apple_service, "_http", httpx.Client(transport=httpx.MockTransport(apple)))
    monkeypatch.setattr(apple_service, "_keys", (0, {}))
    return apple


@pytest.fixture
def our_key(options) -> None:
    pem = OUR_KEY.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )
    options(apple_team="TEAM", apple_key_id="KEY", apple_key=pem.decode())


def proof(sub="apple-lea", email=LEA, *, key=APPLE_KEY, kid="one", **claims) -> dict:
    now = int(time.time())
    said = {
        "iss": "https://appleid.apple.com",
        "aud": "app.choosy.mobile",
        "sub": sub,
        "email": email,
        "email_verified": True,
        "iat": now,
        "exp": now + 86400,
        "nonce": hashlib.sha256(NONCE.encode()).hexdigest(),
    } | claims
    said = {name: value for name, value in said.items() if value is not None}
    return {"identity_token": jwt.encode(said, key, "RS256", headers={"kid": kid}), "nonce": NONCE, "code": "code"}


def enter(client, guest=None, password=None, **asked):
    body = {**proof(**asked), "password": password}
    if guest:
        body["guest"] = guest["Authorization"].split()[1]
    return client.post(f"{API}/auth/apple", json=body)


def opened(res) -> dict[str, str]:
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def me(client, auth) -> dict:
    return client.get(f"{API}/users/me", headers=auth).json()


def test_the_first_time_creates_an_account_and_the_next_ones_open_it(client, apple):
    first = enter(client)
    mine = me(client, opened(first))
    assert first.json()["is_new"] is True
    assert (mine["email"], mine["is_guest"], mine["has_password"]) == (LEA, False, False)
    # Apple may give another address later, or none: the person is the same.
    for email in ("another@example.com", None):
        again = enter(client, email=email)
        assert again.json()["is_new"] is False
        assert me(client, opened(again)) == mine
    assert enter(client, sub="someone else", email="max@example.com").json()["is_new"] is True


def test_a_hidden_address_is_an_address(client, apple):
    hidden = "x7f@privaterelay.appleid.com"
    res = enter(client, email=hidden, email_verified="true", is_private_email="true")
    assert me(client, opened(res))["email"] == hidden


@pytest.mark.parametrize(
    "wrong",
    [
        {"key": OTHER_KEY},
        {"kid": "unknown"},
        {"aud": "app.other.mobile"},
        {"aud": "host.exp.Exponent"},
        {"iss": "https://example.com"},
        {"exp": 1_700_000_000},
        {"iat": 1_700_000_000},
        {"iat": None},
        {"nonce": None},
        {"nonce": NONCE},
        {"sub": None},
    ],
    ids=lambda wrong: "-".join(f"{name}={value}"[:20] for name, value in wrong.items() if name != "key") or "key",
)
def test_what_is_not_from_apple_for_us_now_opens_nothing(client, apple, wrong, session_factory):
    assert enter(client, **wrong).status_code == 403
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(AppUser)) == 0


@pytest.mark.parametrize(
    "forged", ["nonsense", jwt.encode({"sub": "apple-lea"}, "s" * 32, "HS256", {"kid": "one"})], ids=["text", "ours"]
)
def test_another_kind_of_token_opens_nothing(client, apple, forged):
    assert client.post(f"{API}/auth/apple", json=proof() | {"identity_token": forged}).status_code == 403


def test_expo_go_is_only_for_the_test_mode(client, apple, options):
    options(test_mode=True)
    assert enter(client, aud="host.exp.Exponent").status_code == 200


def test_the_keys_of_apple_are_read_once_then_when_they_change(client, apple, monkeypatch):
    for _ in range(3):
        opened(enter(client))
    assert enter(client, kid="invented").status_code == 403
    assert apple.key_reads == 1, "an invented key does not make us ask"
    apple.keys = {"two": OTHER_KEY}
    read_at, keys = apple_service._keys
    monkeypatch.setattr(apple_service, "_keys", (read_at - 120, keys))
    opened(enter(client, key=OTHER_KEY, kid="two"))
    # What is known still works when Apple is down.
    apple.is_down = True
    monkeypatch.setattr(apple_service, "_keys", (0, apple_service._keys[1]))
    opened(enter(client, key=OTHER_KEY, kid="two"))


def test_without_apple_one_is_told_to_try_again(client, apple):
    apple.is_down = True
    res = enter(client)
    assert res.status_code == 503 and "use your email" in res.json()["detail"]


@pytest.mark.parametrize("claims", [{"email": None}, {"email_verified": False}], ids=["none", "unchecked"])
def test_without_a_checked_address_there_is_no_account(client, apple, claims):
    assert enter(client, **claims).status_code == 422


def test_a_guest_keeps_what_they_ranked(client, apple, deezer, phone):  # noqa: F811
    mine = import_as(client, phone)
    answer(client, phone, mine, 101, 102)
    res = enter(client, guest=phone)
    assert res.json()["is_new"] is True
    assert music(client, opened(res))[12345]["playlist_id"] == mine
    assert client.get(f"{API}/users/me", headers=phone).status_code == 401, "the session of the guest is over"
    # Later, from another phone, where they first started as a guest.
    other = {"Authorization": f"Bearer {client.post(f'{API}/auth/guest').json()['access_token']}"}
    import_as(client, other, "https://www.deezer.com/playlist/999")
    again = enter(client, guest=other)
    assert (again.json()["is_new"], again.json()["guest_came_along"]) == (False, True)
    assert len(music(client, opened(again))) == 2


def test_an_address_with_an_account_needs_its_password_once(client, auth, apple, phone, deezer):  # noqa: F811
    import_as(client, phone)
    res = enter(client, guest=phone)
    assert (res.status_code, res.json()["detail"]) == (409, f"{LEA} already has an account")
    assert enter(client, guest=phone, password="wrong password").status_code == 403
    assert len(music(client, phone)) == 1
    res = enter(client, guest=phone, password=PASSWORD)
    assert (res.json()["is_new"], res.json()["guest_came_along"]) == (False, True)
    linked = me(client, opened(res))
    assert linked == me(client, auth) and linked["has_password"] is True
    assert me(client, opened(enter(client)))["user_id"] == linked["user_id"]


def test_two_apple_accounts_never_share_an_address(client, apple):
    opened(enter(client))
    for password in (None, "", "!"):
        assert enter(client, sub="someone else", password=password).status_code == 403


def test_a_suspended_account_stays_closed(client, auth, apple, session_factory):
    opened(enter(client, password=PASSWORD))
    with session_factory() as db:
        db.execute(update(AppUser).values(is_active=False))
        db.commit()
    assert enter(client).status_code == 403


def login(client, password=PASSWORD):
    return client.post(f"{API}/auth/login", json={"email": LEA, "password": password})


def test_without_a_password_the_site_says_how_to_enter_until_one_is_chosen(client, apple):
    mine = opened(enter(client))
    res = login(client)
    assert res.status_code == 403 and "made this account with Apple" in res.json()["detail"]
    change = {"email": "new@example.com", "current_password": ""}
    assert client.patch(f"{API}/users/me", json=change, headers=mine).status_code == 403

    def choose(**confirmed):
        return client.post(f"{API}/users/me/password", json={"new_password": PASSWORD, **confirmed}, headers=mine)

    assert choose().status_code == 403
    assert choose(current_password="").status_code == 403
    opened(enter(client, sub="someone else", email="max@example.com"))
    assert choose(apple=proof(sub="someone else")).status_code == 403
    assert choose(apple=proof(iat=int(time.time()) - 3600)).status_code == 403
    now = opened(choose(apple=proof()))
    assert me(client, now)["has_password"] is True
    assert me(client, opened(login(client))) == me(client, opened(enter(client)))


def delete(client, auth, **confirmed) -> int:
    return client.request("DELETE", f"{API}/users/me", json=confirmed, headers=auth).status_code


def test_apple_confirms_the_end_of_an_account_and_hears_of_it(client, apple, our_key, session_factory):
    mine = opened(enter(client))
    [(path, sent)] = apple.asked
    assert (path, sent["code"], sent["client_id"]) == ("token", "code", "app.choosy.mobile")
    claims = jwt.decode(sent["client_secret"], OUR_KEY.public_key(), ["ES256"], audience="https://appleid.apple.com")
    assert (claims["iss"], claims["sub"]) == ("TEAM", "app.choosy.mobile")
    opened(enter(client))
    assert len(apple.asked) == 1, "one token is enough"
    assert delete(client, mine) == delete(client, mine, current_password="") == 403
    assert delete(client, mine, apple=proof(sub="someone else")) == 403
    assert delete(client, mine, apple=proof()) == 204
    path, sent = apple.asked[-1]
    assert (path, sent["token"], len(apple.asked)) == ("revoke", "kept-1", 2)
    with session_factory() as db:
        assert db.scalars(select(AppleAccount)).all() == db.scalars(select(AppUser)).all() == []
    assert enter(client).json()["is_new"] is True, "one may come back"


def test_an_account_opened_before_the_key_was_there_is_told_too(client, apple, options, our_key):
    options(apple_key="")
    mine = opened(enter(client))
    assert apple.asked == []
    options(
        apple_key=OUR_KEY.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        ).decode()
    )
    assert delete(client, mine, apple=proof()) == 204
    assert [(path, sent.get("token")) for path, sent in apple.asked] == [("token", None), ("revoke", "kept-1")]


def test_when_apple_does_not_answer_the_account_goes_all_the_same(client, auth, apple, our_key):
    mine = opened(enter(client, password=PASSWORD))
    apple.is_down = True
    assert delete(client, mine, current_password=PASSWORD) == 204
    apple.is_down = False
    assert enter(client).json()["is_new"] is True


def test_a_guest_confirms_nothing(client, apple, phone):  # noqa: F811
    assert delete(client, phone, current_password="") == 403
    sign_up(client, "max")
    assert delete(client, phone, apple=proof()) == 403
