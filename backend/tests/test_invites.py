import io
from types import SimpleNamespace

import pytest
from conftest import deezer_track, sign_up
from PIL import Image
from test_api import API, import_playlist, play
from test_profiles import hide, profile, rate, show_to
from test_social import ask, names

from app.api.link_preview import _site
from app.models import Invite, Playlist
from app.services.deezer_service import DeezerService

ALBUM = "https://www.deezer.com/album/302127"
TRACKS = range(101, 109)


@pytest.fixture
def ranked(client, auth, deezer, session_factory) -> int:
    """Lea's album of eight tracks, from the best to the worst."""
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    album = import_playlist(client, auth, ref=ALBUM).json()["playlist"]["playlist_id"]
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    return album


def send(client, auth, playlist_id, befriends=True):  # noqa: F811
    return client.post(f"{API}/playlists/{playlist_id}/invites", json={"befriends": befriends}, headers=auth)


@pytest.fixture
def token(client, auth, ranked) -> str:
    return send(client, auth, ranked).json()["token"]


def open_as_guest(client, token) -> tuple[dict[str, str], int]:
    res = client.post(f"{API}/invites/{token}/guest")
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}, res.json()["playlist_id"]


def comparison(client, auth, token) -> dict:
    res = client.get(f"{API}/invites/{token}/comparison", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def test_one_link_for_each_choice(client, auth, ranked, token):
    assert send(client, auth, ranked).json()["token"] == token
    assert send(client, auth, ranked, befriends=False).json()["token"] != token


def test_a_link_needs_something_to_compare(client, auth, playlist_id):
    res = send(client, auth, playlist_id)
    assert res.status_code == 409 and "2 more duels" in res.json()["detail"]


def test_only_the_owner_sends_a_link(client, auth, ranked, token):
    assert send(client, sign_up(client, "max"), ranked).status_code == 404
    guest, album = open_as_guest(client, token)
    assert send(client, guest, album).status_code == 403


def test_a_stranger_sees_the_invitation_but_not_the_ranking(client, auth, ranked, token):
    """Even when the profile is closed and the ranking hidden: sending the link is a choice."""
    show_to(client, auth, "private")
    hide(client, auth, ranked)
    shown = client.get(f"{API}/invites/{token}").json()
    assert shown["sender"]["username"] == "lea" and shown["title"] == "Discovery" and shown["nb_tracks"] == 8
    assert "email" not in shown["sender"]
    guest, _ = open_as_guest(client, token)
    assert client.get(f"{API}/playlists/{ranked}", headers=guest).status_code == 404
    waiting = comparison(client, guest, token)
    assert waiting["waiting_for"] == "me"
    assert waiting["their_top"] == [] and waiting["compatibility"] is None


def test_a_guest_ranks_at_once_without_deezer_then_compares(client, deezer, token, session_factory):
    deezer.down = True
    guest, album = open_as_guest(client, token)
    assert [p["playlist_id"] for p in client.get(f"{API}/playlists", headers=guest).json()] == [album]
    for _ in range(3):
        play(client, guest, album)
    assert comparison(client, guest, token)["waiting_for"] == "me"
    play(client, guest, album)
    rate(session_factory, album, {i: 1000 + 100 * i for i in TRACKS})
    result = comparison(client, guest, token)
    assert result["waiting_for"] is None and result["compatibility"]["score"] < 0.3
    assert result["my_top"][0]["track_id"] == 108 and result["their_top"][0]["track_id"] == 101


def test_a_long_playlist_compares_after_one_pause(client, auth, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(101, 201)]
    mine = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    rate(session_factory, mine, {i: 1000 - i for i in range(101, 201)})
    guest, theirs = open_as_guest(client, send(client, auth, mine).json()["token"])
    for _ in range(20):
        play(client, guest, theirs)
    assert comparison(client, guest, send(client, auth, mine).json()["token"])["compatibility"] is not None


def test_the_sender_and_someone_who_ranks_it_already(client, auth, ranked, token, session_factory):
    assert comparison(client, auth, token)["is_sender"] is True
    max_auth = sign_up(client, "max")
    assert comparison(client, max_auth, token)["playlist_id"] is None
    album = import_playlist(client, max_auth, ref=ALBUM).json()["playlist"]["playlist_id"]
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    assert client.post(f"{API}/invites/{token}/start", headers=max_auth).json()["playlist_id"] == album
    assert comparison(client, max_auth, token)["compatibility"]["score"] > 0.7


@pytest.mark.parametrize("before", [None, "asked", "received"])
def test_the_friendship_of_the_link_is_immediate(client, auth, token, before):
    max_auth = sign_up(client, "max")
    if before:
        ask(client, *((max_auth, "lea") if before == "asked" else (auth, "max")))
    for _ in range(2):
        assert client.post(f"{API}/invites/{token}/friend", headers=max_auth).status_code == 204
    assert names(client, auth) == {"friends": ["max"], "received": [], "sent": []}


def test_no_friendship_unless_it_was_offered(client, auth, ranked, token):
    alone = send(client, auth, ranked, befriends=False).json()["token"]
    assert client.post(f"{API}/invites/{alone}/friend", headers=sign_up(client, "max")).status_code == 403
    assert client.post(f"{API}/invites/{token}/friend", headers=auth).status_code == 400
    guest, _ = open_as_guest(client, token)
    assert client.post(f"{API}/invites/{token}/friend", headers=guest).status_code == 403


def test_a_link_survives_starting_over_but_not_the_ranking(client, auth, token, session_factory):
    again = import_playlist(client, auth, overwrite=True, ref=ALBUM).json()["playlist"]["playlist_id"]
    guest, _ = open_as_guest(client, token)
    assert comparison(client, guest, token)["waiting_for"] == "sender"
    client.delete(f"{API}/playlists/{again}", headers=auth)
    assert client.get(f"{API}/invites/{token}").status_code == 404
    with session_factory() as db:
        assert db.query(Invite).count() == 0 and db.query(Playlist).count() == 1


# --- what messages show ---


def test_the_page_of_a_link_for_messages(client, auth, token):
    client.patch(f"{API}/users/me", json={"username": 'L"<b>'}, headers=auth)
    page = client.get(f"/i/{token}")
    assert page.status_code == 200 and "L&quot;&lt;b&gt; ranked Discovery" in page.text and "<b>" not in page.text
    assert f'content="http://testserver/api/v1/invites/{token}/card.jpg"' in page.text
    assert client.get("/i/nothing").status_code == 404


def test_the_picture_of_a_link_is_on_the_site_that_made_it(monkeypatch):
    request = SimpleNamespace(headers={"host": "one-deployment.test"}, url=SimpleNamespace(scheme="https"))
    monkeypatch.setenv("VERCEL_PROJECT_PRODUCTION_URL", "choosy.test")
    monkeypatch.setenv("VERCEL_BRANCH_URL", "dev.choosy.test")
    for env, site in (("production", "https://choosy.test"), ("preview", "https://dev.choosy.test")):
        monkeypatch.setenv("VERCEL_ENV", env)
        assert _site(request) == site


@pytest.mark.parametrize("cover", [None, b"broken", "image"])
def test_the_card_is_drawn_with_or_without_the_cover(client, token, monkeypatch, cover):
    if cover == "image":
        content = io.BytesIO()
        Image.new("RGB", (500, 500), "red").save(content, "JPEG")
        cover = content.getvalue()
    monkeypatch.setattr(DeezerService, "get_image", staticmethod(lambda url: cover))
    card = client.get(f"{API}/invites/{token}/card.jpg")
    assert card.status_code == 200
    assert Image.open(io.BytesIO(card.content)).size == (1200, 630)


def test_images_come_from_deezer_only():
    assert DeezerService.get_image("https://evil.test/a.jpg") is None
    assert DeezerService.get_image("https://dzcdn.net.evil.test/a.jpg") is None


# --- other networks ---


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("lea.b", "lea.b"),
        (" @lea ", "lea"),
        ("https://www.instagram.com/lea_b/?igsh=abc", "lea_b"),
        ("https://www.tiktok.com/@lea", "lea"),
        ("", None),
    ],
)
def test_the_name_on_another_network(client, auth, typed, saved):
    client.patch(f"{API}/users/me", json={"instagram": "before", "tiktok": "other"}, headers=auth)
    res = client.patch(f"{API}/users/me", json={"instagram": typed}, headers=auth)
    assert res.status_code == 200 and res.json()["instagram"] == saved and res.json()["tiktok"] == "other"


def test_a_wrong_name_is_refused(client, auth):
    for typed in ("two words", "javascript:alert(1)", "a" * 31):
        assert client.patch(f"{API}/users/me", json={"instagram": typed}, headers=auth).status_code == 422


def test_networks_show_with_the_profile_only(client, auth):
    client.patch(f"{API}/users/me", json={"instagram": "lea"}, headers=auth)
    max_auth = sign_up(client, "max")
    assert profile(client, max_auth, "lea")["socials"] == {"instagram": "lea", "tiktok": None, "snapchat": None}
    show_to(client, auth, "friends")
    assert "instagram" not in str(profile(client, max_auth, "lea"))
