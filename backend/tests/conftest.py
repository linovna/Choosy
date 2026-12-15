import os

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["DEMO_PLAYLIST_ID"] = "777"

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.services import demo_service
from app.services.deezer_service import DeezerService, TrackDetails


def deezer_track(track_id: int, **overrides) -> dict:
    return {
        "id": track_id,
        "title": f"Track {track_id}",
        "artist": {"name": f"Artist {track_id}"},
        "album": {"title": "Album", "cover_big": f"https://covers.test/{track_id}.jpg"},
        "duration": 200,
        "preview": f"https://previews.test/stale-{track_id}.mp3",
        "readable": True,
        **overrides,
    }


class FakeDeezer:
    """What the Deezer API answers; tests change it freely."""

    def __init__(self) -> None:
        self.tracks: list[dict] = [deezer_track(i) for i in (101, 102, 103, 104)]
        self.down = False

    def get_playlist(self, _id: int) -> dict:
        if self.down:
            raise HTTPException(status_code=502, detail="Deezer API error")
        return {"title": "Road trip", "picture_medium": "https://covers.test/p.jpg"}

    def get_tracks(self, _id: int) -> list[dict]:
        return self.tracks

    def get_details(self, track_id: int) -> TrackDetails:
        return TrackDetails(
            cover_url=f"https://covers.test/{track_id}.jpg", preview_url=f"https://previews.test/fresh-{track_id}.mp3"
        )


@pytest.fixture
def deezer(monkeypatch) -> FakeDeezer:
    fake = FakeDeezer()
    demo_service._sample_cache.clear()
    monkeypatch.setattr(DeezerService, "get_playlist", lambda _self, i: fake.get_playlist(i))
    monkeypatch.setattr(DeezerService, "get_playlist_tracks", lambda _self, i: fake.get_tracks(i))
    monkeypatch.setattr(DeezerService, "get_track_details", lambda _self, i: fake.get_details(i))
    return fake


@pytest.fixture
def session_factory():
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
    res = client.post("/api/v1/auth/register", json={"username": name, "email": email, "password": "password123"})
    assert res.status_code == 201, res.text
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "password123"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def auth(client) -> dict[str, str]:
    return sign_up(client, "lea")
