import os

os.environ.setdefault("DATABASE_URL", "sqlite+pysqlite:///:memory:")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.dependencies import get_db
from app.core.security import get_password_hash
from app.db.base import Base
from app.main import app
from app.models import AppUser
from app.services.deezer_service import DeezerService


engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _seed_user() -> None:
    db = TestingSessionLocal()
    if not db.query(AppUser).filter(AppUser.email == "smoke@example.com").first():
        db.add(
            AppUser(
                username="smoke-user",
                email="smoke@example.com",
                password_hash=get_password_hash("password123"),
                is_active=True,
            )
        )
        db.commit()
    db.close()


def _patch_deezer(monkeypatch):
    monkeypatch.setattr(
        DeezerService,
        "get_playlist",
        lambda self, _: {
            "title": "Smoke Playlist",
            "description": "smoke",
            "picture_medium": "https://example.com/p-med.jpg",
            "picture_big": "https://example.com/p-big.jpg",
            "duration": 400,
            "nb_tracks": 2,
        },
    )
    monkeypatch.setattr(
        DeezerService,
        "get_playlist_tracks",
        lambda self, _: [
            {
                "id": 101,
                "title": "Track One",
                "artist": {"name": "Artist A"},
                "album": {"title": "Album A"},
                "duration": 200,
                "preview": "https://example.com/preview1.mp3",
            },
            {
                "id": 102,
                "title": "Track Two",
                "artist": {"name": "Artist B"},
                "album": {"title": "Album B"},
                "duration": 200,
                "preview": "https://example.com/preview2.mp3",
            },
        ],
    )
    monkeypatch.setattr(
        DeezerService,
        "get_track_cover_image_url",
        lambda self, track_id: f"https://example.com/{track_id}.jpg",
    )


def test_login_and_protected_me():
    _seed_user()
    login = client.post("/api/v1/auth/login", json={"email": "smoke@example.com", "password": "password123"})
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/api/v1/users/me", headers=_auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == "smoke@example.com"


def test_playlist_import_list_and_matchup_flow(monkeypatch):
    _seed_user()
    _patch_deezer(monkeypatch)

    login = client.post("/api/v1/auth/login", json={"email": "smoke@example.com", "password": "password123"})
    token = login.json()["access_token"]
    headers = _auth_headers(token)

    imported = client.post(
        "/api/v1/playlists/import",
        json={"playlist_url_or_id": "https://www.deezer.com/playlist/12345", "overwrite": False},
        headers=headers,
    )
    assert imported.status_code == 200
    payload = imported.json()
    assert payload["status"] in ("imported", "exists")
    playlist_id = payload["playlist"]["playlist_id"]

    playlists = client.get("/api/v1/playlists", headers=headers)
    assert playlists.status_code == 200
    assert len(playlists.json()) >= 1

    tracks = client.get(f"/api/v1/playlists/{playlist_id}/tracks", headers=headers)
    assert tracks.status_code == 200
    assert len(tracks.json()) >= 2

    nxt = client.get(f"/api/v1/matchups/next?playlist_id={playlist_id}", headers=headers)
    assert nxt.status_code == 200
    next_payload = nxt.json()

    result = client.post(
        "/api/v1/matchups/result",
        json={
            "playlist_id": playlist_id,
            "track_a_id": next_payload["track_a"]["track"]["track_id"],
            "track_b_id": next_payload["track_b"]["track"]["track_id"],
            "result": "A",
        },
        headers=headers,
    )
    assert result.status_code == 200
    result_payload = result.json()
    assert result_payload["result"] == "A"

