from datetime import date, timedelta

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import select, update
from test_api import API, guest, import_playlist
from test_profiles import befriend, profile, rate

from app.core.config import get_settings
from app.core.skins import SKINS, Feats, earned
from app.models import Album, Comparison, Playlist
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
    most = Feats(*[10_000] * 13, has_old=True, friends=10_000, has_final=True)
    assert earned(most) == list(SKINS)


def test_a_record_earns_skins_for_good(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 4)
    assert owned(client, auth) == {"classic"}
    play_all(session_factory, playlist_id, 5)
    assert owned(client, auth) == {"classic", "doughnut", "cassette"}
    play_all(session_factory, playlist_id, 20)
    assert owned(client, auth) == {"classic", "doughnut", "cassette", "glass", "gem"}
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200
    assert owned(client, auth) == {"classic", "doughnut", "cassette", "glass", "gem"}


def test_albums_count_by_artist_and_by_decade(client, auth, deezer, session_factory):
    for i, year in enumerate((1971, 1985, 1999, 2004), start=1):
        album = import_playlist(client, auth, ref=f"https://www.deezer.com/album/{i}").json()["playlist"]
        # The tracks of an album come with its first duel or the opening of its page.
        client.get(f"{API}/playlists/{album['playlist_id']}/tracks", headers=auth)
        play_all(session_factory, album["playlist_id"], 5)
        with session_factory() as db:
            db.execute(update(Album).where(Album.album_id == i).values(release_date=date(year, 1, 1)))
            db.commit()
    assert {"coin", "ticket", "pick", "globe"} <= owned(client, auth)
    assert not {"cat", "cassette", "turntable"} & owned(client, auth)


def test_many_duels_in_a_day_or_on_one_ranking_count(client, auth, playlist_id, session_factory):
    for _ in range(5):
        pair = client.get(f"{API}/matchups/next", params={"playlist_id": playlist_id}, headers=auth).json()
        a, b = (pair[side]["track"]["track_id"] for side in ("track_a", "track_b"))
        answer = {"playlist_id": playlist_id, "track_a_id": a, "track_b_id": b, "result": "A"}
        assert client.post(f"{API}/matchups/result", json=answer, headers=auth).status_code == 200
    with session_factory() as db:
        user_id = db.scalar(select(Playlist.user_id).where(Playlist.playlist_id == playlist_id))
        duels = db.scalars(select(Comparison).where(Comparison.user_id == user_id)).all()
        assert len(duels) == 5
        feats = SkinService._feats(db, user_id)
        assert (feats.duels_in_a_day, feats.duels_on_one, feats.days) == (5, 5, 1)
        # Half of them on another day.
        for duel in duels[::2]:
            duel.created_at -= timedelta(days=3)
        db.flush()
        feats = SkinService._feats(db, user_id)
        assert (feats.duels_in_a_day, feats.duels_on_one, feats.days) == (3, 5, 2)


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
        assert {name for name, skin in skins(client, auth).items() if skin["is_new"]} == {"doughnut", "cassette"}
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
    assert seen["skins"] == ["cassette", "doughnut"]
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
