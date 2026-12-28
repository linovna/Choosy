"""The tastes in the database, and what they may reveal. Needs PostgreSQL, for its index of vectors."""

import numpy as np
import pytest
from conftest import POSTGRES_URL, refresh_figures, sign_up
from sqlalchemy import func, insert, select, text
from test_api import API, guest
from test_profiles import befriend

from app.models import Album, AppUser, Playlist, PlaylistTrack, TastePerson, TasteSpace, Track
from app.services import taste_space_service
from app.services.figures_service import delete_rankings
from app.services.taste_space_service import MIN_PEOPLE, TasteSpaceService

pytestmark = pytest.mark.skipif(not POSTGRES_URL, reason="needs PostgreSQL")

ALBUMS, SONGS = 6, 8


def rank(db, user_id: int, album: int, sign: int, rng, *, lean: float = 0, hidden: bool = False) -> int:
    """Loves the even songs when `sign` is 1, the odd ones when it is -1; the first half more, as they `lean`."""
    values = {"user_id": user_id, "album_id": album, "nb_tracks": SONGS, "duration_sec": 0, "is_hidden": hidden}
    playlist_id = db.scalar(insert(Playlist).values(values).returning(Playlist.playlist_id))
    db.execute(
        insert(PlaylistTrack),
        [
            {
                "playlist_id": playlist_id,
                "track_id": 100 * album + song,
                "position": song,
                "elo_rating": 800
                + sign * (200 if song % 2 == 0 else -200)
                + lean * (150 if song <= SONGS / 2 else -150)
                + 60 * rng.normal(),
                "doubt": 60,
                "matches_played": 6,
                "draws": 6,
            }
            for song in range(1, SONGS + 1)
        ],
    )
    return playlist_id


@pytest.fixture
def crowd(client, session_factory):
    """Two families of tastes. Lea and Tom are in the first, without any album in common; Max, her friend, too."""
    rng = np.random.default_rng(0)
    people = {name: sign_up(client, name) for name in ("lea", "max", "tom")}
    befriend(client, people["lea"], people["max"])
    with session_factory() as db:
        for album in range(1, ALBUMS + 1):
            db.add(Album(album_id=album, title=f"Album {album}", artist=f"Artist {album}"))
            db.flush()
            for song in range(1, SONGS + 1):
                db.add(
                    Track(
                        track_id=100 * album + song,
                        title="Song",
                        artist=f"Artist {album}",
                        album=f"Album {album}",
                        album_id=album,
                        duration_sec=200,
                    )
                )
        db.flush()
        ids = dict(db.execute(select(AppUser.username, AppUser.user_id)).all())
        for name, albums in (("lea", (1, 2)), ("max", (1, 2, 3)), ("tom", (4, 5, 6))):
            for album in albums:
                rank(db, ids[name], album, 1, rng)
        for n in range(MIN_PEOPLE + 20):
            values = {"username": f"p{n}", "email": f"p{n}@example.com", "password_hash": "!", "is_suggested": False}
            user_id = db.scalar(insert(AppUser).values(values).returning(AppUser.user_id))
            lean = rng.normal()
            for album in rng.choice(ALBUMS, 3, replace=False):
                rank(db, user_id, int(album) + 1, 1 if n % 2 else -1, rng, lean=lean)
        refresh_figures(db)
        db.commit()
    return people, ids


def taste_map(client, auth) -> dict:
    res = client.get(f"{API}/taste/map", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def everyone(client, auth, body: dict) -> dict:
    """All the squares of all the levels, put back together."""
    dots, names = [], []
    for level in range(body["levels"]):
        for column in range(2**level):
            for row in range(2**level):
                where = {"version": body["version"], "level": level, "column": column, "row": row}
                res = client.get(f"{API}/taste/map/dots", params=where, headers=auth)
                assert res.status_code == 200, res.text
                dots += res.json()["dots"]
                names += [p and p["username"] for p in res.json()["people"]]
    return {"dots": dots, "names": names}


def placed(session_factory, user_id: int) -> bool:
    with session_factory() as db:
        return db.get(TastePerson, user_id) is not None


def test_the_map_of_everyone(client, crowd):
    people, _ = crowd
    body = taste_map(client, people["lea"])
    assert body["nb_people"] == MIN_PEOPLE + 23
    assert sum(body["crowd"][1::2]) == body["nb_people"]
    assert len(everyone(client, people["lea"], body)["dots"]) == 2 * (body["nb_people"] - 1), "everyone but oneself"
    assert [f["username"] for f in body["friends"]] == ["max"]
    assert 0 <= body["me"]["rarity"] <= 1 and not body["me"]["is_sure"]
    # A friend is told as rare as they read it themselves.
    assert body["friends"][0]["rarity"] == pytest.approx(taste_map(client, people["max"])["me"]["rarity"], abs=0.03)


def test_the_index_finds_a_close_taste_without_any_album_in_common(client, crowd, session_factory):
    people, ids = crowd
    taste_map(client, people["lea"])
    with session_factory() as db:
        service = TasteSpaceService()
        space = service.current(db)
        taste = service.find(db, space, viewer=db.get(AppUser, ids["lea"]))
        found = service.closest(db, taste, among=AppUser.is_suggested & (AppUser.user_id != ids["lea"]), limit=5)
        assert set(found) == {ids["max"], ids["tom"]}, "however few the index may return, it goes on until it has them"
        assert found[ids["tom"]] > space.close_from


def test_each_one_is_in_one_square_of_one_level(client, crowd, monkeypatch):
    people, _ = crowd
    body = taste_map(client, people["lea"])
    assert body["levels"] == 1
    whole = everyone(client, people["lea"], body)
    monkeypatch.setattr(taste_space_service, "FIRST_DOTS", 20)
    assert (levels := taste_map(client, people["lea"])["levels"]) == 3, "20, then 80, then 320 at most"
    parts = everyone(client, people["lea"], body | {"levels": levels})
    pairs = [sorted(zip(all["dots"][::2], all["dots"][1::2], strict=True)) for all in (whole, parts)]
    assert pairs[0] == pairs[1]
    where = {"version": body["version"], "level": 0, "column": 0, "row": 0}
    first = client.get(f"{API}/taste/map/dots", params=where, headers=people["lea"]).json()
    assert 19 <= len(first["people"]) <= 20
    where["version"] += 1
    assert client.get(f"{API}/taste/map/dots", params=where, headers=people["lea"]).json()["dots"] == []


def test_dots_have_the_names_of_those_who_agree_to_be_shown(client, crowd, session_factory):
    people, _ = crowd
    body = taste_map(client, people["lea"])
    names = everyone(client, people["lea"], body)["names"]
    assert len(names) == MIN_PEOPLE + 22
    # The crowd opted out of suggestions: only a friend may still find them here.
    assert sorted(filter(None, names)) == ["max", "tom"]
    for name in ("max", "tom"):
        client.patch(f"{API}/users/me", json={"is_suggested": False}, headers=people[name])
    assert [name for name in everyone(client, people["lea"], body)["names"] if name] == ["max"]


def suggested(client, auth) -> list[str]:
    return [person["username"] for person in client.get(f"{API}/friends/similar", headers=auth).json()]


@pytest.mark.parametrize("visibility", ["friends", "private"])
def test_a_closed_profile_is_a_dot_without_a_name(client, crowd, session_factory, visibility):
    people, ids = crowd
    before = taste_map(client, people["lea"])
    for name in ("max", "tom"):
        client.patch(f"{API}/users/me", json={"visibility": visibility}, headers=people[name])
    with session_factory() as db:
        TasteSpaceService().learn(db)
        assert {ids["max"], ids["tom"]} <= set(db.scalars(select(TastePerson.user_id)))
    body = taste_map(client, people["lea"])
    names = everyone(client, people["lea"], body)["names"]
    assert (body["nb_people"], len(names)) == (before["nb_people"], before["nb_people"] - 1), "both still count"
    # A friend is named only when their profile is open to us: Max in the first case, nobody in the second.
    assert [f["username"] for f in body["friends"]] == (["max"] if visibility == "friends" else [])
    assert "tom" not in suggested(client, people["lea"])
    assert ("max" in names, "tom" in names) == (visibility == "friends", False)


def test_a_hidden_ranking_leaves_the_vector(client, crowd, session_factory):
    people, ids = crowd
    before = taste_map(client, people["tom"])["me"]
    with session_factory() as db:
        known = np.array(db.get(TastePerson, ids["tom"]).taste)
        rng = np.random.default_rng(1)
        for album in (1, 2, 3):
            rank(db, ids["tom"], album, -1, rng, hidden=True)
        refresh_figures(db)
        db.commit()
    assert taste_map(client, people["tom"])["me"] != before, "it counts for oneself"
    with session_factory() as db:
        assert db.get(TastePerson, ids["tom"]).taste == pytest.approx(known, abs=1e-3), "and for nobody else"


def test_learning_again_replaces_everything(client, crowd, session_factory):
    people, ids = crowd
    taste_map(client, people["lea"])
    with session_factory() as db:
        TasteSpaceService().learn(db)
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(TasteSpace)) == 1
        assert db.scalar(select(func.count()).select_from(TastePerson)) == MIN_PEOPLE + 23
    client.request("DELETE", f"{API}/users/me", json={"current_password": "password123"}, headers=people["max"])
    assert not placed(session_factory, ids["max"])


def test_a_small_crowd_has_no_map(client, crowd, deezer, session_factory):
    people, ids = crowd
    with session_factory() as db:
        extras = select(AppUser.user_id).where(AppUser.username.like("p%"))
        delete_rankings(db, Playlist.user_id.in_(extras))
        db.execute(text("DELETE FROM app_user WHERE username LIKE 'p%'"))
        db.commit()
    body = taste_map(client, people["lea"])
    assert (body["nb_people"], body["crowd"], body["me"]) == (3, [], None)
    assert client.get(f"{API}/taste/map", headers=guest(client)).status_code == 403
