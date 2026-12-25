import io

import pytest
from conftest import code_of, sign_up
from PIL import Image
from sqlalchemy import func, select
from test_api import API, guest
from test_covers import picture

from app.models import UserPhoto

PHOTO, AVATAR = f"{API}/users/me/photo", f"{API}/users/me/avatar"


def stored(session_factory) -> int:
    with session_factory() as db:
        return db.scalar(select(func.count()).select_from(UserPhoto))


def test_a_photo_is_kept_small_and_shown_to_others(client, auth):
    noise = Image.effect_noise((3000, 2000), 80).convert("RGB")
    out = io.BytesIO()
    noise.save(out, "JPEG", quality=70)
    res = client.put(PHOTO, content=out.getvalue(), headers=auth)
    assert res.status_code == 200, res.text
    url = res.json()["avatar_url"]
    photo = client.get(url)
    assert photo.headers["content-type"] == "image/webp"
    with Image.open(io.BytesIO(photo.content)) as image:
        assert image.size == (320, 320)
    assert len(photo.content) < 60_000, "noise is the worst case: a real photo is far lighter"
    seen = client.get(f"{API}/profiles?code={code_of('lea')}", headers=sign_up(client, "max")).json()["user"]
    assert seen["avatar_url"] == url


def test_only_one_photo_is_kept(client, auth, session_factory):
    first, second = (client.put(PHOTO, content=picture(), headers=auth).json()["avatar_url"] for _ in range(2))
    assert first != second
    assert client.get(first).status_code == 404
    assert client.get(second).status_code == 200
    assert stored(session_factory) == 1


def test_a_drawing_replaces_the_photo(client, auth, session_factory):
    client.put(PHOTO, content=picture(), headers=auth)
    me = client.put(AVATAR, json={"design": "waves.emerald.42"}, headers=auth).json()
    assert (me["avatar_url"], me["avatar_design"]) == (None, "waves.emerald.42")
    assert stored(session_factory) == 0
    assert client.get(f"{API}/users/me", headers=auth).json() == me


@pytest.mark.parametrize(
    "design", ["", "waves", "waves.emerald", "waves.emerald.12345", "a.b.1\n", "<b>.a.1", "x" * 99]
)
def test_a_drawing_is_only_a_few_words(client, auth, design):
    assert client.put(AVATAR, json={"design": design}, headers=auth).status_code == 422


def test_what_is_not_an_image_changes_nothing(client, auth, session_factory):
    url = client.put(PHOTO, content=picture(), headers=auth).json()["avatar_url"]
    assert client.put(PHOTO, content=b"<svg/>", headers=auth).status_code == 400
    assert client.get(url).status_code == 200


def test_guests_have_no_photo(client, deezer):
    visitor = guest(client)
    assert client.put(PHOTO, content=picture(), headers=visitor).status_code == 403
    assert client.put(AVATAR, json={"design": "waves.emerald.42"}, headers=visitor).status_code == 403
    assert client.put(PHOTO, content=picture()).status_code == 401
