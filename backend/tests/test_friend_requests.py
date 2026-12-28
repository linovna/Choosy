"""A request that is declined, taken back or sent again: docs/social-rules.md#friends."""

import pytest
from conftest import code_of, sign_up
from sqlalchemy import select
from test_api import API
from test_profiles import befriend
from test_push import apple, key, remember  # noqa: F401
from test_social import ask, my_id, names

from app.models import AppUser, Friendship
from app.services import friend_service
from app.services.friend_service import FriendService
from app.services.waiting_service import nb_waiting


@pytest.fixture
def max_auth(client) -> dict[str, str]:
    return sign_up(client, "max")


def relations(client, *people) -> tuple[str, ...]:
    """Between two people, as each sees it."""
    codes = [client.get(f"{API}/users/me", headers=who).json()["code"] for who in people]
    return tuple(
        client.get(f"{API}/profiles", params={"code": code}, headers=who).json()["relation"]
        for who, code in zip(people, reversed(codes), strict=True)
    )


def end(client, auth, other) -> int:
    return client.delete(f"{API}/friends/{my_id(client, other)}", headers=auth).status_code


NOTHING = {"friends": [], "received": [], "sent": []}


def test_the_one_who_was_declined_never_knows(client, auth, max_auth, apple):  # noqa: F811
    remember(client, max_auth, "a" * 64)
    ask(client, auth, "max")
    assert end(client, max_auth, auth) == 200
    assert names(client, max_auth) == NOTHING and names(client, auth)["sent"] == ["max"]
    assert relations(client, auth, max_auth) == ("sent", "none")
    # Neither again, nor after taking it back, and with one notice in all.
    for _ in range(2):
        assert ask(client, auth, "max").json()["sent"][0]["username"] == "max"
        assert names(client, max_auth) == NOTHING
        assert end(client, auth, max_auth) == 200
        assert names(client, auth) == names(client, max_auth) == NOTHING
    assert end(client, max_auth, auth) == 404, "nothing left to decline"
    assert len(apple.said) == 1
    # The one who declined may change their mind.
    ask(client, auth, "max")
    ask(client, max_auth, "lea")
    assert names(client, auth)["friends"] == ["max"] and names(client, max_auth)["friends"] == ["lea"]


def test_a_request_taken_back_comes_again_without_a_second_notice(client, auth, max_auth, session_factory):
    told = []
    with session_factory() as db:
        lea = db.scalar(select(AppUser).where(AppUser.username == "lea"))
        max_ = db.scalar(select(AppUser).where(AppUser.username == "max"))

        def request(who, other) -> None:
            FriendService().request(db, user=who, code=other.code, tell=lambda user_id, _: told.append(user_id))

        request(lea, max_)
        FriendService().remove(db, user_id=lea.user_id, other_id=max_.user_id)
        assert names(client, max_auth) == names(client, auth) == NOTHING
        assert relations(client, auth, max_auth) == ("none", "none")
        assert client.post(f"{API}/friends/{lea.user_id}/accept", headers=max_auth).status_code == 404
        request(lea, max_)
        assert names(client, max_auth)["received"] == ["lea"]
        assert told == [max_.user_id]
        # Taken back again: the other one, who sees nothing any more, asks for the first time.
        FriendService().remove(db, user_id=lea.user_id, other_id=max_.user_id)
        request(max_, lea)
        assert told == [max_.user_id, lea.user_id]
    assert names(client, auth)["received"] == ["max"] and names(client, max_auth)["sent"] == ["lea"]


def test_an_invitation_makes_friends_whatever_came_before(client, auth, max_auth, session_factory):
    ask(client, auth, "max")
    end(client, max_auth, auth)
    end(client, auth, max_auth)
    with session_factory() as db:
        FriendService().befriend(db, user_id=my_id(client, auth), other_id=my_id(client, max_auth))
        [link] = db.scalars(select(Friendship))
        assert link.accepted_at and not link.put_away_at and not link.taken_back_at
    assert names(client, auth)["friends"] == ["max"]
    # Ending it leaves nothing: one may ask again, and be seen.
    end(client, max_auth, auth)
    ask(client, auth, "max")
    assert names(client, max_auth)["received"] == ["lea"]


def test_the_latest_request_comes_first_and_only_those_to_answer_count(client, auth, session_factory):
    for name in ("tom", "ann", "zoe"):
        ask(client, sign_up(client, name), "lea")
    assert names(client, auth)["received"] == ["zoe", "ann", "tom"]
    zoe = client.get(f"{API}/friends", headers=auth).json()["received"][0]["user_id"]
    client.delete(f"{API}/friends/{zoe}", headers=auth)
    assert names(client, auth)["received"] == ["ann", "tom"]
    with session_factory() as db:
        assert nb_waiting(db, user=db.scalar(select(AppUser).where(AppUser.username == "lea"))) == 2


def test_few_requests_wait_at_once(client, auth, max_auth, monkeypatch):
    monkeypatch.setattr(friend_service, "MOST_WAITING", 1)
    zoe = sign_up(client, "zoe")
    ask(client, auth, "max")
    end(client, max_auth, auth)
    # One that was declined counts, or the refusal would tell.
    res = ask(client, auth, "zoe")
    assert res.status_code == 409 and "have not answered" in res.json()["detail"]
    assert ask(client, auth, "max").status_code == 200, "already there"
    # Accepting is not asking.
    ask(client, zoe, "lea")
    assert ask(client, auth, "zoe").status_code == 200
    end(client, auth, max_auth)
    assert ask(client, auth, "max").status_code == 200


def test_blocking_does_not_open_the_way_to_ask_again(client, auth, max_auth):
    max_ = my_id(client, max_auth)
    ask(client, auth, "max")
    end(client, max_auth, auth)
    # The one who was declined blocks, then unblocks.
    client.post(f"{API}/blocks", json={"code": code_of("max")}, headers=auth)
    assert names(client, auth) == NOTHING
    client.delete(f"{API}/blocks/{max_}", headers=auth)
    ask(client, auth, "max")
    assert names(client, max_auth) == NOTHING and names(client, auth)["sent"] == ["max"]

    # Someone blocked while their request waited.
    zoe = sign_up(client, "zoe")
    ask(client, zoe, "lea")
    client.post(f"{API}/blocks", json={"code": code_of("zoe")}, headers=auth)
    client.delete(f"{API}/blocks/{my_id(client, zoe)}", headers=auth)
    assert names(client, auth)["received"] == [] == names(client, zoe)["sent"]
    ask(client, zoe, "lea")
    assert names(client, auth)["received"] == []


def test_someone_declined_is_not_suggested(client, auth, max_auth):
    zoe = sign_up(client, "zoe")
    befriend(client, max_auth, auth)
    befriend(client, max_auth, zoe)

    def suggested(who) -> list[str]:
        return [p["username"] for p in client.get(f"{API}/friends/suggestions", headers=who).json()]

    assert (suggested(auth), suggested(zoe)) == (["zoe"], ["lea"])
    ask(client, zoe, "lea")
    end(client, auth, zoe)
    assert (suggested(auth), suggested(zoe)) == ([], [])
    end(client, zoe, auth)
    assert (suggested(auth), suggested(zoe)) == ([], ["lea"])
