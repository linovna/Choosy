import os
import time

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["DEMO_PLAYLIST_IDS"] = "777"
os.environ["MIN_PEOPLE_FOR_COMMON_SCORES"] = "5"
os.environ["TEST_MODE"] = ""

import bcrypt
import httpx
import only_changed  # before the application, whose start it watches
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, func, select, text, update
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import session
from app.db.base import Base
from app.main import app
from app.models import Album, AppUser, DeezerPlaylist, Playlist
from app.services import (
    apple_service,
    deezer_service,
    demo_service,
    featured_service,
    figures_service,
    preview_service,
    push_service,
    visits_service,
)
from app.services.deezer_service import DeezerService

# An empty database, whose tables are deleted: the same tests then run on PostgreSQL.
POSTGRES_URL = os.getenv("TEST_DATABASE_URL")


def pytest_addoption(parser) -> None:
    parser.addoption("--changed", action="store_true", help="leave out the tests that already passed on the same code")


def pytest_configure(config) -> None:
    config.addinivalue_line("markers", "whole: looks at the whole application, so --changed never leaves it out")
    if only_what_changed(config):
        config.pluginmanager.register(only_changed.OnlyChanged(config), "only_changed")
    else:
        only_changed.watch.stop()


def only_what_changed(config) -> bool:
    # On PostgreSQL, the results are not those of SQLite.
    return config.option.changed and not POSTGRES_URL


def pytest_xdist_auto_num_workers(config) -> int:
    """Four processes for the whole suite, unless `npm run check` found more room. None for a few tests,
    over before the processes start, nor on PostgreSQL, where the tests share one database."""
    chosen = config.option.file_or_dir or config.option.keyword
    is_short = chosen or (only_what_changed(config) and only_changed.has_few_left(not config.option.markexpr))
    allowed = int(os.getenv("PYTEST_XDIST_AUTO_NUM_WORKERS", "4"))  # What `npm run check` leaves to this part.
    return 0 if POSTGRES_URL or is_short else min(allowed, os.cpu_count() or 1)


_gensalt = bcrypt.gensalt


@pytest.fixture(scope="session", autouse=True)
def cheap_password_hashes():
    """bcrypt is slow on purpose: at its usual cost, hashing took two thirds of the time of the tests."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(bcrypt, "gensalt", lambda: _gensalt(rounds=4))
        yield


def preview_url(track_id: int, minutes: float = 15) -> str:
    return f"https://previews.test/{track_id}.mp3?hdnea=exp={int(time.time() + minutes * 60)}~acl=x"


def deezer_track(track_id: int, **overrides) -> dict:
    return {
        "id": track_id,
        "title": f"Track {track_id}",
        "artist": {"name": f"Artist {track_id}"},
        "album": {"id": track_id // 100, "title": "Album", "cover_big": f"https://covers.test/{track_id}.jpg"},
        "duration": 200,
        "isrc": f"TEST{track_id}",
        "preview": preview_url(track_id),
        "readable": True,
        **overrides,
    }


class FakeDeezer:
    """What the Deezer API answers; tests change it freely."""

    def __init__(self) -> None:
        self.tracks: list[dict] = [deezer_track(i) for i in (101, 102, 103, 104)]
        self.found: list[dict] = []
        self.artists: list[dict] = []
        self.released: dict[int, list[dict]] = {}
        self.library: dict[str, list[dict]] = {"albums": [], "playlists": []}
        # Asked one by one: what is told of a song, and those that Deezer no longer knows.
        self.known: dict[int, dict] = {}
        self.dead: set[int] = set()
        self.private = False
        self.down = False
        self.calls: list[str] = []

    def get_playlist(self, _id: int) -> dict:
        self._count("playlist")
        return {
            "title": "Road trip",
            "picture_medium": "https://covers.test/p.jpg",
            "creator": {"id": 7, "name": "Deezer Charts"},
            "nb_tracks": len(self.tracks),
            "duration": sum(t["duration"] for t in self.tracks),
        }

    def get_tracks(self, _id: int) -> list[dict]:
        self._count("tracks")
        return self.tracks

    def get_album(self, album_id: int) -> dict:
        self._count("album")
        return {
            "id": album_id,
            "title": "Discovery",
            "artist": {"name": "Daft Punk"},
            "release_date": "2001-03-07",
            "cover_medium": "https://covers.test/a-med.jpg",
            "cover_big": "https://covers.test/a-big.jpg",
            "nb_tracks": len(self.tracks),
            "tracks": {"data": self.tracks},
        }

    def search_albums(self, text: str, *, limit: int) -> list[dict]:
        self._count(f"search {text}")
        return self.found[:limit]

    def search_artists(self, name: str, *, limit: int) -> list[dict]:
        self._count(f"artist {name}")
        return self.artists[:limit]

    def get_artist_albums(self, artist_id: int) -> list[dict]:
        self._count(f"albums of {artist_id}")
        return self.released[artist_id]

    def search_tracks(self, text: str, *, limit: int) -> list[dict]:
        self._count(f"search {text}")
        return self.tracks[:limit]

    def get_user(self, user_id: int) -> dict:
        self._count("user")
        return {"id": user_id, "name": "dadbond"}

    def get_library(self, kind: str) -> list[dict]:
        if self.private:
            raise HTTPException(status_code=404, detail="Not found on Deezer, or not public")
        self._count(kind)
        return list(self.library[kind])

    def get_album_tracks(self, album_id: int) -> list[dict]:
        self._count("album tracks")
        return self.tracks

    def get_track(self, track_id: int) -> dict:
        self._count("track")
        if track_id in self.dead:
            raise HTTPException(status_code=404, detail="Not found on Deezer, or not public")
        return self.known.get(track_id) or deezer_track(track_id, release_date="1999-10-12")

    def get_same_recording(self, isrc: str) -> dict:
        self._count(f"isrc {isrc}")
        return deezer_track(900, isrc=isrc)

    def _count(self, kind: str) -> None:
        if self.down:
            raise HTTPException(status_code=502, detail="Deezer API error")
        self.calls.append(kind)


@pytest.fixture(scope="session", autouse=True)
def no_network():
    """A test that forgets to fake a service fails at once, instead of using the quota of Deezer."""

    def refuse(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"A test asks the real {request.url.host}")

    with pytest.MonkeyPatch.context() as patch:
        for service in (apple_service, deezer_service, push_service, visits_service):
            patch.setattr(service, "_http", httpx.Client(transport=httpx.MockTransport(refuse)))
        yield


@pytest.fixture(autouse=True)
def prepares(monkeypatch):
    """The music of Home is not taken from Deezer in the background, except by the tests that call what this gives."""
    prepare = featured_service._prepare
    monkeypatch.setattr(featured_service, "_looked_on", None)
    monkeypatch.setattr(featured_service, "_prepare", lambda db: None)
    return lambda: monkeypatch.setattr(featured_service, "_prepare", prepare)


@pytest.fixture
def deezer(monkeypatch) -> FakeDeezer:
    return fake_deezer(monkeypatch)


def fake_deezer(monkeypatch) -> FakeDeezer:
    fake = FakeDeezer()
    demo_service._demo_cache.clear()
    demo_service._demo_failures.clear()
    preview_service._refreshed_at.clear()
    preview_service._retry_at.clear()
    monkeypatch.setattr(DeezerService, "get_playlist", lambda _self, i: fake.get_playlist(i))
    monkeypatch.setattr(DeezerService, "get_playlist_tracks", lambda _self, i: fake.get_tracks(i))
    monkeypatch.setattr(DeezerService, "get_album", lambda _self, i: fake.get_album(i))
    monkeypatch.setattr(DeezerService, "get_album_tracks", lambda _self, i: fake.get_album_tracks(i))
    monkeypatch.setattr(
        DeezerService, "search_albums", lambda _self, text, limit: fake.search_albums(text, limit=limit)
    )
    monkeypatch.setattr(
        DeezerService, "search_tracks", lambda _self, text, limit: fake.search_tracks(text, limit=limit)
    )
    monkeypatch.setattr(
        DeezerService, "search_artists", lambda _self, name, limit: fake.search_artists(name, limit=limit)
    )
    monkeypatch.setattr(DeezerService, "get_artist_albums", lambda _self, i: fake.get_artist_albums(i))
    monkeypatch.setattr(DeezerService, "get_user", lambda _self, i: fake.get_user(i))
    monkeypatch.setattr(DeezerService, "get_user_albums", lambda _self, _i: fake.get_library("albums"))
    monkeypatch.setattr(DeezerService, "get_user_playlists", lambda _self, _i: fake.get_library("playlists"))
    monkeypatch.setattr(DeezerService, "get_track", lambda _self, i: fake.get_track(i))
    monkeypatch.setattr(DeezerService, "get_same_recording", lambda _self, isrc: fake.get_same_recording(isrc))
    return fake


@pytest.fixture(scope="session")
def engine():
    """One for all the tests: an engine remembers the SQL it compiled."""
    if POSTGRES_URL:
        engine = create_engine(POSTGRES_URL, pool_size=20)
        with engine.begin() as db:
            db.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    else:
        engine = create_engine(
            "sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        # SQLite ignores foreign keys, hence ON DELETE CASCADE, unless asked.
        event.listen(engine, "connect", lambda conn, _: conn.execute("PRAGMA foreign_keys=ON"))
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def empty_tables(engine) -> bytes | None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    return None if POSTGRES_URL else engine.raw_connection().driver_connection.serialize()


@pytest.fixture
def session_factory(engine, empty_tables):
    """Tables as new for each test, the ids starting at 1 again. SQLite restores a copy, faster than creating them."""
    if empty_tables is None:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
    else:
        engine.raw_connection().driver_connection.deserialize(empty_tables)
    factory = sessionmaker(bind=engine, autoflush=False)
    yield factory
    with factory() as db:
        assert_figures_are_right(db)


def assert_figures_are_right(db) -> None:
    """Whatever a test did, the saved figures are those of a full count: none was forgotten on the way."""
    rule = {**figures_service.computed_figures(), "is_counted": func.coalesce(figures_service.should_count(), False)}
    names = list(rule)
    for playlist_id, *values in db.execute(
        select(Playlist.playlist_id, *(getattr(Playlist, name) for name in names), *rule.values())
    ):
        saved, counted = values[: len(names)], values[len(names) :]
        assert saved == pytest.approx(counted), f"ranking {playlist_id}: {names}"
    people = select(func.count()).where(Playlist.album_id == Album.album_id, Playlist.is_counted).correlate(Album)
    for album_id, saved, counted in db.execute(select(Album.album_id, Album.nb_people, people.scalar_subquery())):
        assert saved == counted, f"album {album_id}"
    of_deezer = Playlist.deezer_playlist_id
    counted = select(of_deezer, func.count()).where(Playlist.is_counted, of_deezer.is_not(None)).group_by(of_deezer)
    people = {i: n for i, n in db.execute(counted)}
    saved = db.execute(select(DeezerPlaylist.deezer_playlist_id, DeezerPlaylist.nb_people))
    assert {i: n for i, n in saved if n > 0} == people


def refresh_figures(db) -> None:
    """For a test that writes duels in the database by itself."""
    figures_service.tracks_changed(db, Playlist.playlist_id > 0)


@pytest.fixture(scope="session")
def visitor():
    """One for all the tests: each start of the application makes FastAPI look at every route again, which is slow.
    Entered, the client also keeps one event loop for all its requests."""
    with TestClient(app) as client:
        yield client


@pytest.fixture
def client(session_factory, visitor, monkeypatch) -> TestClient:
    # Not `dependency_overrides`, with which FastAPI looks at what a route depends on again at each request.
    monkeypatch.setattr(session, "SessionLocal", session_factory)
    visitor.cookies.clear()
    return visitor


def sign_up(client: TestClient, name: str) -> dict[str, str]:
    email = f"{name}@example.com"
    res = client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    assert res.status_code == 201, res.text
    headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    # Sign-up gives a random name: the tests need a known one, even "admin", which nobody can choose.
    with session.SessionLocal() as db:
        db.execute(update(AppUser).where(AppUser.email == email.lower()).values(username=name))
        db.commit()
    return headers


def code_of(name: str) -> str:
    """What the address of this person's profile ends with. One person a name, in most tests."""
    with session.SessionLocal() as db:
        return db.scalar(select(AppUser.code).where(AppUser.username == name)) or "nobody"


@pytest.fixture
def auth(client) -> dict[str, str]:
    return sign_up(client, "lea")


@pytest.fixture
def playlist_id(client, auth, deezer) -> int:
    res = client.post("/api/v1/playlists/import", json={"link": "https://www.deezer.com/playlist/12345"}, headers=auth)
    return res.json()["playlist"]["playlist_id"]
