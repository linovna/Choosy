import os
import time

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["DEMO_PLAYLIST_IDS"] = "777"

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.services import demo_service, preview_service
from app.services.deezer_service import DeezerService

# An empty database, whose tables are deleted: the same tests then run on PostgreSQL.
POSTGRES_URL = os.getenv("TEST_DATABASE_URL")


def preview_url(track_id: int, minutes: float = 15) -> str:
    return f"https://previews.test/{track_id}.mp3?hdnea=exp={int(time.time() + minutes * 60)}~acl=x"


def deezer_track(track_id: int, **overrides) -> dict:
    return {
        "id": track_id,
        "title": f"Track {track_id}",
        "artist": {"name": f"Artist {track_id}"},
        "album": {"title": "Album", "cover_big": f"https://covers.test/{track_id}.jpg"},
        "duration": 200,
        "preview": preview_url(track_id),
        "readable": True,
        **overrides,
    }


class FakeDeezer:
    """What the Deezer API answers; tests change it freely."""

    def __init__(self) -> None:
        self.tracks: list[dict] = [deezer_track(i) for i in (101, 102, 103, 104)]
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

    def get_track(self, track_id: int) -> dict:
        self._count("track")
        return deezer_track(track_id)

    def _count(self, kind: str) -> None:
        if self.down:
            raise HTTPException(status_code=502, detail="Deezer API error")
        self.calls.append(kind)


@pytest.fixture
def deezer(monkeypatch) -> FakeDeezer:
    fake = FakeDeezer()
    demo_service._demo_cache.clear()
    demo_service._demo_failures.clear()
    preview_service._refreshed_at.clear()
    preview_service._retry_at.clear()
    monkeypatch.setattr(DeezerService, "get_playlist", lambda _self, i: fake.get_playlist(i))
    monkeypatch.setattr(DeezerService, "get_playlist_tracks", lambda _self, i: fake.get_tracks(i))
    monkeypatch.setattr(DeezerService, "get_album", lambda _self, i: fake.get_album(i))
    monkeypatch.setattr(DeezerService, "get_track", lambda _self, i: fake.get_track(i))
    return fake


@pytest.fixture
def session_factory():
    if POSTGRES_URL:
        engine = create_engine(POSTGRES_URL, pool_size=20)
        Base.metadata.drop_all(bind=engine)
    else:
        engine = create_engine(
            "sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        # SQLite ignores foreign keys, hence ON DELETE CASCADE, unless asked.
        event.listen(engine, "connect", lambda conn, _: conn.execute("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(bind=engine)
    yield sessionmaker(bind=engine, autoflush=False)
    engine.dispose()


@pytest.fixture
def client(session_factory):
    def override():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override
    yield TestClient(app)
    app.dependency_overrides.clear()


def sign_up(client: TestClient, name: str) -> dict[str, str]:
    email = f"{name}@example.com"
    res = client.post("/api/v1/auth/register", json={"email": email, "password": "password123"})
    assert res.status_code == 201, res.text
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "password123"})
    headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    # Sign-up gives a random name: the tests need a known one.
    assert client.patch("/api/v1/users/me", json={"username": name}, headers=headers).status_code == 200
    return headers


@pytest.fixture
def auth(client) -> dict[str, str]:
    return sign_up(client, "lea")


@pytest.fixture
def playlist_id(client, auth, deezer) -> int:
    res = client.post("/api/v1/playlists/import", json={"link": "https://www.deezer.com/playlist/12345"}, headers=auth)
    return res.json()["playlist"]["playlist_id"]
