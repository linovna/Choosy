import io
from types import SimpleNamespace

import pytest
from conftest import deezer_track, sign_up
from PIL import Image
from test_accounts import PASSWORD
from test_api import API, import_playlist, play
from test_profiles import hide, profile, rate, show_to
from test_social import ask, my_id, names

from app.api.link_preview import _site
from app.models import AppUser, Invite, Playlist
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


def call_me(client, auth, token, name) -> None:
    assert client.put(f"{API}/invites/{token}/name", json={"name": name}, headers=auth).status_code == 204


def join(client, auth, token) -> None:
    assert client.post(f"{API}/invites/{token}/start", headers=auth).status_code == 200


def comparison(client, auth, token, person=None) -> dict:
    url = f"{API}/invites/{token}/comparison" + (f"?person={person}" if person else "")
    res = client.get(url, headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def test_one_link_for_each_choice(client, auth, ranked, token):
    assert send(client, auth, ranked).json()["token"] == token
    assert send(client, auth, ranked, befriends=False).json()["token"] != token


def test_a_link_needs_something_to_compare(client, auth, playlist_id):
    res = send(client, auth, playlist_id)
    assert res.status_code == 409 and "2 more duels" in res.json()["detail"]


def test_a_stranger_or_a_guest_sends_no_link(client, auth, ranked, token):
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
    waiting = comparison(client, guest, token)
    assert waiting["needs_name"] and waiting["compatibility"] is None, "who they are comes before the result"
    call_me(client, guest, token, " Zoe ")
    result = comparison(client, guest, token)
    assert result["waiting_for"] is None and result["compatibility"]["score"] < 0.3
    # Both tops, one disagreement and how many answered; the other songs and the others come with an account.
    assert result["is_brief"] and result["nb_people"] == 2 and result["compatibility"]["both_love"] == []
    assert result["my_top"][0]["track_id"] == 108 and result["their_top"][0]["track_id"] == 101
    assert len(result["compatibility"]["disagreements"]) == 1
    assert client.get(f"{API}/invites/{token}/group", headers=guest).status_code == 403


def test_a_long_playlist_compares_after_one_pause(client, auth, deezer, session_factory):
    deezer.tracks = [deezer_track(i) for i in range(101, 201)]
    mine = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    rate(session_factory, mine, {i: 1000 - i for i in range(101, 201)})
    guest, theirs = open_as_guest(client, send(client, auth, mine).json()["token"])
    for _ in range(20):
        play(client, guest, theirs)
    call_me(client, guest, send(client, auth, mine).json()["token"], "Zoe")
    assert comparison(client, guest, send(client, auth, mine).json()["token"])["compatibility"] is not None


def test_the_first_pause_of_who_was_invited_comes_with_enough_to_compare(client, auth, ranked, token):
    """Not after the few duels of a very first set."""
    guest, album = open_as_guest(client, token)
    for _ in range(5):
        play(client, guest, album)
    pair = client.get(f"{API}/matchups/next", params={"playlist_id": album}, headers=guest).json()
    assert pair["dose_done"] is False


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


def befriend(client, auth, other_auth, name) -> None:
    ask(client, auth, name)
    ask(client, other_auth, "lea")


def test_the_friendship_is_the_one_of_the_sender(client, auth, token):
    zoe = sign_up(client, "zoe")
    assert client.post(f"{API}/invites/{token}/friend", headers=zoe).status_code == 204
    assert names(client, zoe)["friends"] == ["lea"]


# --- who answered ---


@pytest.fixture
def group(client, auth, token, session_factory) -> dict[str, dict[str, str]]:
    """Max thinks like Lea, Zoe the opposite. Both answered."""
    people = {"lea": auth}
    for name, order in (("max", -1), ("zoe", 1)):
        people[name] = sign_up(client, name)
        join(client, people[name], token)
        album = client.post(f"{API}/invites/{token}/start", headers=people[name]).json()["playlist_id"]
        rate(session_factory, album, {i: 1000 + order * 100 * i for i in TRACKS})
        assert comparison(client, people[name], token)["compatibility"]
    return people


def group_of(client, auth, token) -> dict:
    res = client.get(f"{API}/invites/{token}/group", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def news(client, auth) -> list[tuple[str, list[str]]]:
    return [
        (n["title"], [p["username"] for p in n["people"]]) for n in client.get(f"{API}/invites", headers=auth).json()
    ]


def test_nothing_is_told_before_someone_agrees(client, auth, ranked, token, session_factory):
    """They may have ranked this music long ago: opening the link must not show it to anyone."""
    max_auth = sign_up(client, "max")
    album = import_playlist(client, max_auth, ref=ALBUM).json()["playlist"]["playlist_id"]
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    before = comparison(client, max_auth, token)
    assert before["has_joined"] is False and before["waiting_for"] is None and before["compatibility"] is None
    assert client.get(f"{API}/invites/{token}/group", headers=max_auth).status_code == 404
    assert group_of(client, auth, token)["people"] == [] and news(client, auth) == []
    join(client, max_auth, token)
    assert news(client, auth) == [], "not before they saw the result themselves"
    assert comparison(client, max_auth, token)["compatibility"]
    assert news(client, auth) == [("Discovery", ["max"])]


def test_the_sender_hears_of_the_answers_until_they_look(client, auth, ranked, token, group):
    assert news(client, auth) == [("Discovery", ["zoe", "max"])]
    assert [p["username"] for p in send(client, auth, ranked).json()["answers"]] == ["zoe", "max"]
    seen = group_of(client, auth, token)
    assert [p["username"] for p in seen["people"]] == ["max", "zoe"], "the closest first"
    assert seen["people"][0]["compatibility"] > 0.5 > seen["people"][1]["compatibility"]
    assert news(client, auth) == [] and news(client, group["max"]) == []


def test_everyone_who_answered_compares_with_each_other(client, auth, token, group):
    seen = group_of(client, group["zoe"], token)
    assert {p["username"]: p["is_sender"] for p in seen["people"]} == {"lea": True, "max": False}
    assert {p["username"] for p in seen["closest"]["people"]} == {"lea", "max"}
    assert seen["favourite"] and seen["divides"] and seen["favourite"] != seen["divides"]
    joined = client.get(f"{API}/invites/{seen['token']}").json()
    assert joined["sender"]["username"] == "lea" and joined["befriends"] is False
    max_id, zoe_id = (my_id(client, group[name]) for name in ("max", "zoe"))
    result = comparison(client, group["zoe"], token, person=max_id)
    assert result["person"]["username"] == "max" and result["compatibility"]["score"] < 0.5
    assert comparison(client, auth, token, person=zoe_id)["compatibility"]["score"] < 0.5
    stranger = sign_up(client, "eve")
    for who, path in ((stranger, "group"), (stranger, f"comparison?person={max_id}"), (auth, "comparison?person=999")):
        assert client.get(f"{API}/invites/{token}/{path}", headers=who).status_code == 404


def test_both_links_of_a_ranking_make_one_group(client, auth, ranked, token, group):
    other = send(client, auth, ranked, befriends=False).json()["token"]
    assert len(group_of(client, auth, other)["people"]) == 2


def test_the_answers_survive_starting_over(client, auth, ranked, token, group, session_factory):
    again = import_playlist(client, auth, overwrite=True, ref=ALBUM).json()["playlist"]["playlist_id"]
    assert group_of(client, auth, token)["people"] == [], "nothing to compare yet"
    rate(session_factory, again, {i: 1000 - 100 * i for i in TRACKS})
    assert len(group_of(client, auth, token)["people"]) == 2


def test_a_guest_has_the_name_they_gave_until_they_have_an_account(client, auth, token, session_factory):
    guest, album = open_as_guest(client, token)
    rate(session_factory, album, {i: 1000 - 100 * i for i in TRACKS})
    assert comparison(client, guest, token)["needs_name"] and news(client, auth) == []
    assert client.put(f"{API}/invites/{token}/name", json={"name": "  "}, headers=guest).status_code == 422
    call_me(client, guest, token, "Zoe")
    comparison(client, guest, token)
    assert news(client, auth) == [("Discovery", ["Zoe"])]


# --- what messages show ---


def test_the_page_of_a_link_for_messages(client, auth, token):
    client.patch(f"{API}/users/me", json={"username": 'L"<b>'}, headers=auth)
    page = client.get(f"/i/{token}")
    assert page.status_code == 200 and "L&quot;&lt;b&gt; ranked Discovery" in page.text and "<b>" not in page.text
    assert f'content="http://testserver/api/v1/invites/{token}/card.jpg"' in page.text
    assert "/apple-touch-icon.png" in page.text
    gone = client.get("/i/nothing")
    assert gone.status_code == 404 and 'content="http://testserver/share.png"' in gone.text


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


# --- friends as soon as the link is followed ---


def test_starting_from_a_link_makes_friends_at_once(client, auth, ranked, token):
    zoe = sign_up(client, "zoe")
    client.get(f"{API}/invites/{token}", headers=zoe)
    client.get(f"/i/{token}")
    assert names(client, zoe)["friends"] == [], "reading it is not following it"
    join(client, zoe, token)
    assert names(client, zoe)["friends"] == names(client, zoe)["friends"] == ["lea"]
    # Whoever ends the friendship may still use the link.
    client.delete(f"{API}/friends/{my_id(client, auth)}", headers=zoe)
    join(client, zoe, token)
    assert names(client, zoe)["friends"] == []


def test_a_link_without_friendship_makes_none(client, auth, ranked):
    alone = send(client, auth, ranked, befriends=False).json()["token"]
    zoe = sign_up(client, "zoe")
    join(client, zoe, alone)
    assert names(client, zoe)["friends"] == []


def test_a_guest_is_a_friend_as_soon_as_they_have_an_account(client, auth, token):
    guest, _ = open_as_guest(client, token)
    assert names(client, auth)["friends"] == []
    body = {"email": "nina@example.com", "password": "password123"}
    new = client.post(f"{API}/auth/convert", json=body, headers=guest).json()["access_token"]
    assert names(client, {"Authorization": f"Bearer {new}"})["friends"] == ["lea"]


def test_a_guest_who_had_an_account_is_a_friend_when_they_sign_in(client, token):
    zoe = sign_up(client, "zoe")
    guest, _ = open_as_guest(client, token)
    body = {"email": "zoe@example.com", "password": PASSWORD, "guest": guest["Authorization"].split()[1]}
    assert client.post(f"{API}/auth/login", json=body).json()["guest_came_along"] is True
    assert names(client, zoe)["friends"] == ["lea"]


def test_a_guest_of_the_app_is_kept_since_their_last_visit(client, token, session_factory):
    for headers, is_kept in (({}, False), ({"X-App-Version": "1.0.2"}, True)):
        res = client.post(f"{API}/invites/{token}/guest", headers=headers)
        guest = {"Authorization": f"Bearer {res.json()['access_token']}"}
        with session_factory() as db:
            assert (db.get(AppUser, my_id(client, guest)).last_login_at is not None) is is_kept
