"""Blocking and reporting: docs/social-rules.md."""

import pytest
from conftest import code_of, sign_up
from sqlalchemy import select
from test_api import API, guest
from test_invites import group, group_of, ranked, token  # noqa: F401
from test_profiles import befriend
from test_social import add, ask, my_id, names

from app.models import AppUser, Report
from scripts.reports import suspend


@pytest.fixture
def max_(client, auth):
    return sign_up(client, "max")


def block(client, auth, username) -> int:
    return client.post(f"{API}/blocks", json={"code": code_of(username)}, headers=auth).status_code


def blocked(client, auth) -> list[str]:
    return [p["username"] for p in client.get(f"{API}/blocks", headers=auth).json()]


def test_neither_finds_the_other(client, auth, max_):
    zoe = sign_up(client, "zoe")
    for who in (auth, max_):
        befriend(client, who, zoe)
    befriend(client, auth, max_)
    assert block(client, auth, "max") == 204
    assert (blocked(client, auth), blocked(client, max_)) == (["max"], []), "the other one is not told"
    for who, other in ((auth, "max"), (max_, "lea")):
        code = code_of(other)
        assert client.get(f"{API}/profiles", params={"code": code}, headers=who).status_code == 404
        assert client.get(f"{API}/friends/search", params={"q": other}, headers=who).json() == []
        assert client.get(f"{API}/friends/suggestions", headers=who).json() == [], "a friend in common"
        assert names(client, who)["friends"] == ["zoe"]
        assert ask(client, who, other).status_code == 404
        assert block(client, who, other) == 404
        report = {"code": code, "reason": "spam"}
        assert client.post(f"{API}/reports", json=report, headers=who).status_code == 404


def test_a_blocked_person_opens_no_ranking(client, auth, max_, playlist_id):
    assert client.get(f"{API}/playlists/{playlist_id}", headers=max_).status_code == 200
    block(client, auth, "max")
    assert client.get(f"{API}/playlists/{playlist_id}", headers=max_).status_code == 404


def test_unblocking_brings_back_nothing_but_the_way(client, auth, max_):
    befriend(client, auth, max_)
    block(client, auth, "max")
    # Only the one who blocked can undo it.
    client.delete(f"{API}/blocks/{my_id(client, auth)}", headers=max_)
    assert blocked(client, auth) == ["max"]
    assert client.delete(f"{API}/blocks/{my_id(client, max_)}", headers=auth).status_code == 204
    assert blocked(client, auth) == [] == names(client, auth)["friends"]
    assert ask(client, max_, "lea").status_code == 200


@pytest.mark.parametrize("by_owner", [True, False])
def test_blocking_ends_the_sharing(client, auth, max_, playlist_id, by_owner):
    befriend(client, auth, max_)
    assert add(client, auth, playlist_id, my_id(client, max_)).status_code == 200
    blocker, other = (auth, "max") if by_owner else (max_, "lea")
    assert block(client, blocker, other) == 204
    assert client.get(f"{API}/playlists/{playlist_id}", headers=max_).status_code == 404
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_members"] == 0


def test_blocking_closes_the_links(client, auth, token, group):  # noqa: F811
    """`group`: Max and Zoe answered the link of Lea."""

    def seen(who):
        return {p["username"] for p in group_of(client, group[who], token)["people"]}

    # Between two people who answered: each still compares with the sender.
    assert block(client, group["zoe"], "max") == 204
    assert (seen("zoe"), seen("max"), seen("lea")) == ({"lea"}, {"lea"}, {"max", "zoe"})
    # With the sender.
    assert block(client, auth, "zoe") == 204
    assert seen("lea") == {"max"}
    for path in ("group", "comparison"):
        assert client.get(f"{API}/invites/{token}/{path}", headers=group["zoe"]).status_code == 404
    for path in ("start", "friend"):
        assert client.post(f"{API}/invites/{token}/{path}", headers=group["zoe"]).status_code == 404


def test_reports_are_kept_for_the_people_who_run_the_app(client, auth, max_, session_factory):
    def report(**what):
        return client.post(f"{API}/reports", json={"code": code_of("max"), **what}, headers=auth).status_code

    assert report(reason="boring") == 422
    assert report(reason="other", details="x" * 501) == 422
    assert report(reason="spam", details="  ") == 204
    assert report(reason="harassment", details=" He insists ") == 204
    with session_factory() as db:
        [found] = db.scalars(select(Report))
        assert (found.reason, found.details) == ("harassment", "He insists"), "the latest one"
        suspend(db, db.scalar(select(AppUser).where(AppUser.username == "max")), is_active=False)
        db.commit()
    assert client.get(f"{API}/users/me", headers=max_).status_code in (401, 403, 404)
    assert client.get(f"{API}/profiles", params={"code": code_of("max")}, headers=auth).status_code == 404


def test_requests_are_limited(client, auth, max_):
    codes = [client.post(f"{API}/friends", json={"code": "nobody"}, headers=auth).status_code for _ in range(31)]
    assert codes == [404] * 30 + [429]
    res = client.post(f"{API}/friends", json={"code": "nobody"}, headers=auth)
    assert "an hour" in res.json()["detail"]


def test_one_does_not_block_oneself_and_guests_block_nobody(client, auth, max_, deezer):
    assert block(client, auth, "lea") == 400
    assert block(client, guest(client), "lea") == 403
