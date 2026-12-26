"""What people are told on their phones: docs/social-rules.md."""

import json

import httpx
import jwt
import pytest
from conftest import code_of, sign_up
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import select
from test_api import API, import_playlist, play
from test_invites import ALBUM, TRACKS, call_me, comparison, open_as_guest, ranked, token  # noqa: F401
from test_profiles import hide, rate
from test_social import ask, my_id

from app.core.config import get_settings
from app.models import Device, Playlist, PlaylistTrack
from app.services import push_service

PHONE, OTHER = "a" * 64, "b" * 64


class Apple:
    def __init__(self) -> None:
        self.heard: list[httpx.Request] = []
        self.gone: set[str] = set()
        self.is_down = False

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.heard.append(request)
        if self.is_down:
            raise httpx.ConnectError("down")
        if request.url.path.rsplit("/", 1)[1] in self.gone:
            return httpx.Response(410, json={"reason": "Unregistered"})
        return httpx.Response(200)

    @property
    def said(self) -> list[str]:
        alerts = [json.loads(r.content)["aps"]["alert"] for r in self.heard]
        return [f"{a['title']} {a['body']}" for a in alerts]


@pytest.fixture
def key():
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def apple(monkeypatch, key) -> Apple:
    pem = key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    ).decode()
    settings = get_settings().model_copy(update={"apple_team": "TEAM", "apple_key_id": "KEY", "apple_key": pem})
    monkeypatch.setattr(push_service, "get_settings", lambda: settings)
    monkeypatch.setattr(push_service, "_signed", None)
    apple = Apple()
    monkeypatch.setattr(push_service, "_http", httpx.Client(transport=httpx.MockTransport(apple)))
    return apple


def remember(client, auth, token=PHONE, **options) -> int:  # noqa: F811
    return client.put(f"{API}/users/me/devices", json={"token": token, **options}, headers=auth).status_code


def test_a_friend_request_is_told_once(client, auth, apple, key):
    assert remember(client, auth) == 204
    max_ = sign_up(client, "max")
    ask(client, max_, "lea")
    assert apple.said == ["max wants to be your friend"]
    [request] = apple.heard
    assert request.url == f"https://api.push.apple.com/3/device/{PHONE}"
    assert request.headers["apns-topic"] == "app.choosy.mobile"
    signed = request.headers["authorization"].removeprefix("bearer ")
    assert jwt.decode(signed, key.public_key(), ["ES256"], options={"verify_iat": False})["iss"] == "TEAM"
    assert jwt.get_unverified_header(signed)["kid"] == "KEY"
    assert json.loads(request.content)["body"] == {"path": "/friends"}
    # Asked twice, or accepted: nothing more.
    ask(client, max_, "lea")
    ask(client, auth, "max")
    assert len(apple.heard) == 1


def test_an_answer_is_told_to_the_sender_without_the_figure(client, auth, token, apple, session_factory):  # noqa: F811
    remember(client, auth, is_test=True)
    guest, album = open_as_guest(client, token)
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    comparison(client, guest, token)
    assert apple.heard == []  # nobody knows yet what to call them
    call_me(client, guest, token, "Sofia")
    comparison(client, guest, token)
    comparison(client, guest, token)
    assert apple.said == ["Sofia answered See how much you agree on Discovery"]
    assert apple.heard[0].url.host == "api.sandbox.push.apple.com"
    assert json.loads(apple.heard[0].content)["body"]["path"].startswith(f"/i/{token}/everyone?person=")


def test_a_phone_belongs_to_whoever_is_signed_in_there(client, auth, apple, session_factory):
    max_ = sign_up(client, "max")
    remember(client, auth)
    remember(client, max_)
    assert client.delete(f"{API}/users/me/devices/{PHONE}", headers=auth).status_code == 204
    with session_factory() as db:
        assert db.scalars(select(Device.token)).all() == [PHONE]
    ask(client, sign_up(client, "zoe"), "lea")
    assert apple.heard == []
    client.delete(f"{API}/users/me/devices/{PHONE}", headers=max_)
    with session_factory() as db:
        assert db.scalars(select(Device.token)).all() == []


def test_a_phone_without_the_app_is_forgotten(client, auth, apple, session_factory):
    remember(client, auth)
    remember(client, auth, OTHER)
    apple.gone = {PHONE}
    ask(client, sign_up(client, "max"), "lea")
    with session_factory() as db:
        assert db.scalars(select(Device.token)).all() == [OTHER]


def test_the_request_is_made_even_when_apple_is_down(client, auth, apple, session_factory):
    remember(client, auth)
    apple.is_down = True
    max_ = sign_up(client, "max")
    assert client.post(f"{API}/friends", json={"code": code_of("lea")}, headers=max_).status_code == 200
    with session_factory() as db:
        assert db.scalars(select(Device.token)).all() == [PHONE]


def test_a_new_password_silences_the_phones(client, auth, session_factory):
    remember(client, auth)
    body = {"current_password": "password123", "new_password": "another-password"}
    assert client.post(f"{API}/users/me/password", json=body, headers=auth).status_code == 200
    with session_factory() as db:
        assert db.scalars(select(Device.token)).all() == []


def test_a_guest_or_a_strange_address_is_refused(client, auth, token):  # noqa: F811
    guest, _ = open_as_guest(client, token)
    assert remember(client, guest) == 403
    assert remember(client, auth, "../../etc") == 422


def test_more_requests_change_the_notice_without_a_sound(client, auth, apple):
    remember(client, auth)
    for name in ("max", "zoe", "tom"):
        ask(client, sign_up(client, name), "lea")
    assert apple.said == [
        "max wants to be your friend",
        "zoe and 1 other want to be your friends",
        "tom and 2 others want to be your friends",
    ]
    assert {request.headers["apns-collapse-id"] for request in apple.heard} == {"friends"}
    assert ["sound" in json.loads(request.content)["aps"] for request in apple.heard] == [True, False, False]
    assert badges(apple) == [1, 2, 3]


def badges(apple) -> list[int]:
    return [json.loads(request.content)["aps"]["badge"] for request in apple.heard]


def test_the_icon_counts_what_the_app_shows(client, auth, token, apple, session_factory):  # noqa: F811
    remember(client, auth)
    max_ = sign_up(client, "max")
    ask(client, max_, "lea")
    guest, album = open_as_guest(client, token)
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    call_me(client, guest, token, "Sofia")
    comparison(client, guest, token)
    assert badges(apple) == [1, 2], "a request, then an answer"
    ask(client, auth, "max")
    ask(client, sign_up(client, "zoe"), "lea")
    assert badges(apple)[-1] == 2, "that of max was accepted"


def test_nothing_rings_at_night(client, auth, apple, monkeypatch):
    monkeypatch.setattr(push_service, "is_night", lambda _now, offset: offset == 60)
    remember(client, auth, utc_offset=60)
    remember(client, auth, OTHER, utc_offset=0)
    ask(client, sign_up(client, "max"), "lea")
    ways = {r.url.path.rsplit("/", 1)[1]: json.loads(r.content)["aps"] for r in apple.heard}
    assert ways[PHONE]["interruption-level"] == "passive" and "sound" not in ways[PHONE]
    assert ways[OTHER]["sound"] == "default"


@pytest.fixture
def friend(client, auth, ranked, session_factory):  # noqa: F811
    """Max, a friend of Lea, one duel away from finishing the album that Lea ranks."""
    headers = sign_up(client, "max")
    ask(client, auth, "max")
    ask(client, headers, "lea")
    album = import_playlist(client, headers, ref=ALBUM).json()["playlist"]["playlist_id"]
    with session_factory() as db:
        for row in db.scalars(select(PlaylistTrack).where(PlaylistTrack.playlist_id == album)):
            row.matches_played = row.draws = 5
        db.get(Playlist, album).nb_rounds = 4
        db.commit()
    return headers, album


def test_a_friend_who_finished_the_same_album_is_told_once(client, auth, friend, ranked, apple):  # noqa: F811
    remember(client, auth)
    max_, album = friend
    play(client, max_, album)
    [said] = apple.said
    assert said.startswith("max ranked Discovery too ")
    assert json.loads(apple.heard[0].content)["body"]["path"] == f"/playlists/{ranked}?with={my_id(client, max_)}"
    play(client, max_, album)
    assert len(apple.heard) == 1


def test_a_hidden_ranking_is_not_told(client, auth, friend, apple):
    remember(client, auth)
    hide(client, *friend)
    play(client, *friend)
    assert apple.heard == []


def test_who_answered_a_link_is_not_told_twice(client, auth, friend, token, apple):  # noqa: F811
    remember(client, auth)
    max_, album = friend
    client.post(f"{API}/invites/{token}/start", headers=max_)
    play(client, max_, album)
    assert apple.heard == []
