from dataclasses import fields
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import select, update
from test_api import API, guest, import_playlist, play
from test_profiles import befriend, profile, rate

from app.core.config import get_settings
from app.core.skins import SKINS, UNBEATEN, Feats, Habits, earned, habits
from app.models import Album, AppUser, Comparison, Playlist
from app.services.skin_service import SkinService

TRACKS = (101, 102, 103, 104)


def skins(client, auth) -> dict[str, dict]:
    res = client.get(f"{API}/skins", headers=auth)
    assert res.status_code == 200, res.text
    return {skin["name"]: skin for skin in res.json()}


def owned(client, auth) -> set[str]:
    return {name for name, skin in skins(client, auth).items() if skin["is_earned"]}


def choose(client, auth, skin):
    return client.put(f"{API}/users/me/skin", json={"skin": skin}, headers=auth)


def play_all(session_factory, playlist_id, matches) -> None:
    rate(session_factory, playlist_id, dict.fromkeys(TRACKS, 800), matches=matches)


def test_everyone_starts_with_the_classic_one(client, auth):
    assert owned(client, auth) == {"classic"}
    assert earned(Feats()) == []


def test_every_skin_can_be_earned():
    def most(kind, **more):
        return kind(**{f.name: f.type is bool or 10_000 for f in fields(kind) if f.name not in more}, **more)

    assert earned(most(Feats, habits=most(Habits, seasons=4))) == list(SKINS)


def test_a_record_earns_skins_for_good(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 4)
    assert owned(client, auth) == {"classic"}
    play_all(session_factory, playlist_id, 5)
    assert owned(client, auth) == {"classic", "doughnut"}
    play_all(session_factory, playlist_id, 20)
    assert owned(client, auth) == {"classic", "doughnut", "glass", "gem", "crown"}
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200
    assert owned(client, auth) == {"classic", "doughnut", "glass", "gem", "crown"}


def test_albums_count_by_artist_and_by_decade(client, auth, deezer, session_factory):
    for i, year in enumerate((1971, 1985, 1999, 2004), start=1):
        album = import_playlist(client, auth, ref=f"https://www.deezer.com/album/{i}").json()["playlist"]
        # The tracks of an album come with its first duel or the opening of its page.
        client.get(f"{API}/playlists/{album['playlist_id']}/tracks", headers=auth)
        play_all(session_factory, album["playlist_id"], 5)
        with session_factory() as db:
            db.execute(update(Album).where(Album.album_id == i).values(release_date=date(year, 1, 1)))
            db.commit()
    assert {"turntable", "ticket", "pick"} <= owned(client, auth)
    assert not {"cat", "cassette"} & owned(client, auth)


def at(*when, ranking=1, duels=1):
    return ranking, datetime(*when), duels


@pytest.mark.parametrize(
    ("played", "name", "value"),
    [
        ([at(2026, 5, 4, 1)], "at_night", False),
        ([at(2026, 5, 4, 2)], "at_night", True),
        ([at(2026, 5, 4, 6)], "at_night", False),
        ([at(2026, 5, 9, 20)], "on_saturday_night", False),
        ([at(2026, 5, 9, 21)], "on_saturday_night", True),
        ([at(2026, 5, 10, 1)], "on_saturday_night", True),
        ([at(2026, 5, 10, 21)], "on_saturday_night", False),
        ([at(2026, 5, 4, 0), at(2026, 5, 5, 12)], "at_noon_and_midnight", False),
        ([at(2026, 5, 4, 0), at(2026, 5, 4, 12, ranking=2)], "at_noon_and_midnight", True),
        ([at(2026, 2, 13, 9)], "on_friday_13", True),
        ([at(2026, 5, 13, 9)], "on_friday_13", False),
        ([at(2026, 12, 24, 9)], "at_christmas", False),
        ([at(2026, 12, 31, 9)], "at_christmas", True),
        ([at(2026, 2, 27), at(2026, 2, 28), at(2026, 3, 1), at(2026, 3, 3)], "days_in_a_row", 3),
        ([at(2025, 12, 1), at(2026, 2, 1), at(2026, 3, 1), at(2026, 6, 1)], "seasons", 3),
        ([at(2026, 1, 1), at(2026, 1, 20, ranking=2), at(2026, 1, 31)], "away", 30),
        ([at(2026, 1, 1, duels=3), at(2026, 1, 1, 9, ranking=2, duels=4), at(2026, 1, 2)], "in_a_day", 7),
    ],
)
def test_when_someone_plays(played, name, value):
    assert getattr(habits(played), name) == value


def test_duels_count_on_the_clock_of_the_person(client, auth, playlist_id, session_factory):
    for result in "AAAAD":
        play(client, auth, playlist_id, result)
    with session_factory() as db:
        for i, duel in enumerate(db.scalars(select(Comparison))):
            # On a Friday, at 23:50 and 0:10 in London, hence the same night in Paris.
            duel.created_at = datetime(2026, 1, 9, 23, 50, tzinfo=UTC) + timedelta(minutes=20 * (i % 2))
        db.commit()
        user_id = db.scalar(select(Playlist.user_id))
        there, here = (SkinService._feats(db, user_id, ZoneInfo(name)) for name in ("Europe/London", "Europe/Paris"))
    assert (there.habits.duels, there.habits.days, there.habits.in_a_day) == (5, 2, 3)
    assert (here.habits.duels, here.habits.days, here.habits.in_a_day) == (5, 1, 5)
    assert (here.duels_on_one, here.undecided) == (5, 1)

    def awake(zone):
        return "owl" in {
            s["name"] for s in client.get(f"{API}/skins?zone={zone}", headers=auth).json() if s["is_earned"]
        }

    assert not awake("Europe/Paris")
    assert not awake("Nowhere/Unknown")
    assert awake("Asia/Kolkata")


def test_what_one_makes_earns_skins(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, UNBEATEN - 1)
    assert not {"crown", "cassette", "bauhaus", "foil"} & owned(client, auth)
    play_all(session_factory, playlist_id, UNBEATEN)
    with session_factory() as db:
        db.execute(update(Playlist).values(cover_url="https://example.com/cover.jpg"))
        db.execute(update(AppUser).values(avatar_design="spiral"))
        db.commit()
    link = client.post(f"{API}/playlists/{playlist_id}/invites", json={"befriends": False}, headers=auth)
    assert link.status_code in (200, 201), link.text
    assert {"crown", "cassette", "bauhaus", "foil"} <= owned(client, auth)


def test_friends_and_shared_rankings_count_for_both(client, auth, playlist_id, session_factory):
    max_ = sign_up(client, "max")
    befriend(client, auth, max_)
    assert "heart" in owned(client, max_)
    user_id = client.get(f"{API}/users/me", headers=max_).json()["user_id"]
    res = client.post(f"{API}/playlists/{playlist_id}/members", json={"user_id": user_id}, headers=auth)
    assert res.status_code == 200, res.text
    play_all(session_factory, playlist_id, 5)
    for who in (auth, max_):
        assert "cherries" in owned(client, who)


def test_a_skin_is_new_until_the_collection_is_opened(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 5)
    for _ in range(2):
        assert {name for name, skin in skins(client, auth).items() if skin["is_new"]} == {"doughnut"}
    assert client.post(f"{API}/skins/seen", headers=auth).status_code == 204
    assert not any(skin["is_new"] for skin in skins(client, auth).values())


def test_one_wears_only_what_one_earned(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 5)
    skins(client, auth)
    for skin in ("gem", "unknown"):
        assert choose(client, auth, skin).status_code == 403
    assert choose(client, auth, "doughnut").json()["record_skin"] == "doughnut"
    # Other people see it on the profile, with the rest of the collection.
    seen = profile(client, sign_up(client, "max"), "lea")
    assert seen["user"]["record_skin"] == "doughnut"
    assert seen["skins"] == ["doughnut"]
    assert choose(client, auth, "classic").status_code == 200


def test_a_guest_collects_too(client, deezer):
    assert owned(client, guest(client)) == {"classic"}


@pytest.mark.parametrize("nb_tracks", [19, 20])
def test_a_long_ranking(client, auth, deezer, session_factory, nb_tracks):
    ids = range(1, nb_tracks + 1)
    deezer.tracks = [deezer_track(i) for i in ids]
    playlist = import_playlist(client, auth).json()["playlist"]
    rate(session_factory, playlist["playlist_id"], dict.fromkeys(ids, 800))
    assert ("ghost" in owned(client, auth)) is (nb_tracks == 20)


def test_only_the_test_mode_unlocks_every_skin(client, auth, playlist_id, session_factory, monkeypatch):
    play_all(session_factory, playlist_id, 5)
    mine = owned(client, auth)
    assert client.post(f"{API}/skins/all", headers=auth).status_code == 404
    assert client.delete(f"{API}/skins/all", headers=auth).status_code == 404
    assert owned(client, auth) == mine

    monkeypatch.setattr(get_settings(), "test_mode", True)
    assert client.post(f"{API}/skins/all", headers=auth).status_code == 204
    assert owned(client, auth) == {"classic", *SKINS}
    assert choose(client, auth, "holo").status_code == 200
    assert client.delete(f"{API}/skins/all", headers=auth).status_code == 204
    assert owned(client, auth) == mine
    assert client.get(f"{API}/users/me", headers=auth).json()["record_skin"] is None
