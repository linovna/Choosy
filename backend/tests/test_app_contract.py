import copy
import json

import pytest

from app.core.app_contract import PUBLISHED, broken, routes_of
from app.main import app

pytestmark = pytest.mark.whole


@pytest.fixture(scope="module")
def routes():
    return routes_of(app.openapi())


@pytest.mark.skipif(not PUBLISHED.exists(), reason="no version of the mobile app is published yet")
def test_the_published_app_still_works(routes):
    assert broken(json.loads(PUBLISHED.read_text()), routes) == []


def test_what_an_installed_app_would_miss_is_seen(routes):
    assert broken(routes, routes) == []

    was = copy.deepcopy(routes)
    was["GET /api/v1/gone"] = was["GET /api/v1/users/me"]
    was["GET /api/v1/users/me"]["answer"]["properties"]["age"] = {"type": "integer"}
    was["GET /api/v1/users/me"]["answer"]["properties"]["username"] = {"type": "integer"}
    was["POST /api/v1/reports"]["sent"]["required"].remove("reason")
    was["POST /api/v1/reports"]["sent"]["properties"]["reason"]["enum"].append("noise")
    assert broken(was, routes) == [
        "GET /api/v1/gone is gone",
        "GET /api/v1/users/me answer.age is gone",
        "GET /api/v1/users/me answer.username may now be string",
        "POST /api/v1/reports sent.reason is now needed",
        "POST /api/v1/reports sent.reason no longer accepts noise",
    ]


def test_what_is_added_breaks_nothing(routes):
    was = copy.deepcopy(routes)
    del was["GET /api/v1/users/me"]["answer"]["properties"]["username"]
    was["GET /api/v1/users/me"]["answer"]["required"].remove("username")
    del was["POST /api/v1/reports"]["sent"]["properties"]["details"]
    del was["GET /api/v1/blocks"]
    assert broken(was, routes) == []


def test_an_old_app_is_told_to_update(client, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "oldest_app", "1.10.0")
    assert client.get("/api/v1/auth/demo", headers={"X-App-Version": "1.9.3"}).status_code == 426
    assert client.get("/api/v1/auth/demo", headers={"X-App-Version": "1.10.0"}).status_code == 200
    assert client.get("/api/v1/auth/demo").status_code == 200
