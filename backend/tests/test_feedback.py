"""What people write to those who run Choosy: docs/social-rules.md#writing-to-us."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, update
from test_accounts import delete_account
from test_admin import admin, read, settings  # noqa: F401  (fixtures)
from test_api import API, guest
from test_cleanup import clean
from test_guest_comes_along import came_along

from app.models import AppUser, Feedback


def write(client, who, words="It would be nice", kind="idea", **headers) -> int:
    body = {"kind": kind, "words": words}
    return client.post(f"{API}/feedback", json=body, headers={**who, **headers}).status_code


def test_it_is_read_then_erased(client, auth, admin, deezer):  # noqa: F811
    phone = {"X-App-Version": "1.2.0", "X-Device-Model": "iPhone17,1"}
    assert write(client, auth, " Line one\nline two \u0000", "problem", **phone) == 204
    assert write(client, guest(client)) == 204
    idea, problem = read(client, admin, "feedback")
    assert (idea["kind"], idea["author"], idea["app"]) == ("idea", None, None)
    assert (problem["words"], problem["app"]) == ("Line one\nline two", "1.2.0, iPhone17,1")
    assert problem["author"]["username"] == "lea" and "email" not in problem["author"]
    for _ in range(2):  # pressed twice
        url = f"{API}/admin/feedback/{idea['feedback_id']}"
        assert client.delete(url, headers=admin).status_code == 204
    assert [f["kind"] for f in read(client, admin, "feedback")] == ["problem"]


@pytest.mark.parametrize(("kind", "words"), [("praise", "Hi"), ("idea", "  "), ("idea", "x" * 2001)])
def test_what_is_refused(client, auth, kind, words):
    assert write(client, auth, words, kind) == 422
    assert client.post(f"{API}/feedback", json={"kind": "idea", "words": "Hi"}).status_code == 401


def test_that_of_a_guest_follows_them_to_their_account(client, auth, admin, deezer):  # noqa: F811
    visitor = guest(client)
    write(client, visitor)
    assert came_along(client, visitor) is True
    [found] = read(client, admin, "feedback")
    assert found["author"]["username"] == "lea"


def test_it_outlives_a_guest_but_not_an_account(client, auth, admin, deezer, session_factory):  # noqa: F811
    write(client, guest(client), "From a guest")
    write(client, auth, "From Lea")
    with session_factory() as db:
        old = datetime.now(UTC) - timedelta(days=3)
        db.execute(update(AppUser).where(AppUser.is_guest).values(created_at=old))
        db.commit()
    clean(session_factory)
    assert delete_account(client, auth).status_code == 204
    [left] = read(client, admin, "feedback")
    assert (left["words"], left["author"]) == ("From a guest", None)
    with session_factory() as db:
        assert db.scalars(select(Feedback.user_id)).all() == [None]
