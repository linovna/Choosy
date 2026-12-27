import io
from datetime import UTC, datetime, timedelta

import pytest
from conftest import sign_up
from PIL import Image
from sqlalchemy import func, select, update
from test_api import API, guest, import_playlist

from app.models import AppUser, PlaylistCover
from app.services.image_service import make_square

DEEZER_IMAGE = "https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg"


def picture(size=(900, 600), kind="JPEG", **options) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, "red").save(out, kind, **options)
    return out.getvalue()


def url_of(playlist_id) -> str:
    return f"{API}/playlists/{playlist_id}/cover"


@pytest.fixture
def uploaded(client, auth, playlist_id) -> str:
    """The address of an uploaded cover."""
    res = client.put(url_of(playlist_id), content=picture(), headers=auth)
    assert res.status_code == 200, res.text
    return res.json()["picture_big"]


def stored(session_factory) -> int:
    with session_factory() as db:
        return db.scalar(select(func.count()).select_from(PlaylistCover))


@pytest.mark.parametrize("kind", ["JPEG", "PNG", "WEBP"])
def test_an_image_is_drawn_again_as_a_small_square(client, auth, playlist_id, kind):
    exif = Image.Exif()
    exif[0x010E] = "secret place"
    content = picture(kind=kind, exif=exif) + b"<script>alert(1)</script>"
    assert b"secret place" in content
    body = client.put(url_of(playlist_id), content=content, headers=auth).json()
    assert body["picture_med"] == body["picture_big"]
    assert body["own_picture_big"] != body["picture_big"]
    res = client.get(body["picture_big"])
    assert (res.headers["content-type"], res.headers["x-content-type-options"]) == ("image/webp", "nosniff")
    assert b"secret" not in res.content and b"script" not in res.content
    with Image.open(io.BytesIO(res.content)) as image:
        assert (image.format, image.size, dict(image.getexif())) == ("WEBP", (600, 600), {})


def test_a_photo_taken_sideways_is_turned():
    exif = Image.Exif()
    exif[0x0112] = 6
    image = Image.new("RGB", (400, 200), "red")
    image.paste("blue", (0, 0, 200, 200))
    out = io.BytesIO()
    image.save(out, "PNG", exif=exif)
    with Image.open(io.BytesIO(make_square(out.getvalue(), side=640))) as cover:
        top, bottom = cover.convert("RGB").getpixel((100, 10)), cover.convert("RGB").getpixel((100, 190))
    assert top[2] > 200 and bottom[0] > 200


@pytest.mark.parametrize(
    "content",
    [
        b"",
        b"<html><script>alert(1)</script></html>",
        b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
        picture(kind="GIF"),
        picture()[:200],
        picture(kind="PNG")[:60],
        picture(kind="PNG", size=(6000, 4000)),
    ],
)
def test_anything_else_is_refused(client, auth, playlist_id, content, session_factory):
    headers = auth | {"Content-Type": "image/jpeg"}
    assert client.put(url_of(playlist_id), content=content, headers=headers).status_code == 400
    assert stored(session_factory) == 0


def test_a_heavy_file_is_refused(client, auth, playlist_id, monkeypatch):
    monkeypatch.setattr("app.api.images.MAX_UPLOAD_BYTES", 1000)
    assert client.put(url_of(playlist_id), content=picture(), headers=auth).status_code == 413


def test_who_can_send_a_cover(client, auth, playlist_id, deezer):
    assert client.put(url_of(playlist_id), content=picture()).status_code == 401
    assert client.put(url_of(playlist_id), content=picture(), headers=sign_up(client, "max")).status_code == 404
    visitor = guest(client)
    theirs = client.get(f"{API}/playlists", headers=visitor).json()[0]["playlist_id"]
    assert client.put(url_of(theirs), content=picture(), headers=visitor).status_code == 403
    album = import_playlist(client, auth, ref="https://www.deezer.com/album/12345").json()["playlist"]["playlist_id"]
    assert client.put(url_of(album), content=picture(), headers=auth).status_code == 400


def test_a_cover_is_an_image_of_deezer_or_nothing(client, auth, playlist_id):
    url = f"{API}/playlists/{playlist_id}"
    original = client.get(url, headers=auth).json()["picture_big"]
    for bad in (
        "http://cdn-images.dzcdn.net/a.jpg",
        "https://evil.test/a.jpg",
        "https://evil.test/.dzcdn.net",
        "https://dzcdn.net.evil.test/a.jpg",
        "https://evil.test\\@cdn-images.dzcdn.net/a.jpg",
        "https://a@cdn-images.dzcdn.net/a.jpg",
        "javascript:alert(1)",
        "/api/v1/covers/abc",
    ):
        assert client.patch(url, json={"cover_url": bad}, headers=auth).status_code == 422, bad
    assert client.patch(url, json={"cover_url": DEEZER_IMAGE}, headers=auth).json()["picture_big"] == DEEZER_IMAGE
    assert client.patch(url, json={"title": "Mine"}, headers=auth).json()["picture_big"] == DEEZER_IMAGE
    assert client.patch(url, json={"cover_url": None}, headers=auth).json()["picture_big"] == original


def replace(client, auth, playlist_id):
    client.put(url_of(playlist_id), content=picture(), headers=auth)


def reset(client, auth, playlist_id):
    client.patch(f"{API}/playlists/{playlist_id}", json={"cover_url": None}, headers=auth)


def delete_playlist(client, auth, playlist_id):
    client.delete(f"{API}/playlists/{playlist_id}", headers=auth)


def start_over(client, auth, playlist_id):
    assert import_playlist(client, auth, overwrite=True).json()["status"] != "exists"


@pytest.mark.parametrize(("action", "left"), [(replace, 1), (reset, 0), (delete_playlist, 0), (start_over, 0)])
def test_an_image_goes_with_its_use(client, auth, playlist_id, uploaded, session_factory, action, left):
    assert client.get(uploaded).status_code == 200
    action(client, auth, playlist_id)
    assert client.get(uploaded).status_code == 404
    assert stored(session_factory) == left


def test_an_image_goes_with_its_account(client, auth, uploaded, deezer, session_factory):
    with session_factory() as db:  # as if it were an old guest, purged by the next one
        db.execute(
            update(AppUser).values(is_guest=True, last_login_at=None, created_at=datetime.now(UTC) - timedelta(days=3))
        )
        db.commit()
    guest(client)
    assert client.get(uploaded).status_code == 404
    assert stored(session_factory) == 0
