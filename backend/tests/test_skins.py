from collections import Counter
from dataclasses import fields
from datetime import UTC, date, datetime, timedelta
from itertools import pairwise
from zoneinfo import ZoneInfo

import pytest
from conftest import deezer_track, refresh_figures, sign_up
from sqlalchemy import select, update
from test_api import API, guest, import_playlist, play
from test_profiles import befriend, profile, rate

from app.core.config import get_settings
from app.core.skins import EYES, SKINS, UNBEATEN, UPSET, Dressed, Feats, earned, one_of_each
from app.models import Album, AppUser, Comparison, Playlist, PlaylistTrack, UserSkin
from app.services.skin_service import SkinService

TRACKS = (101, 102, 103, 104)


def skins(client, auth) -> dict[str, dict]:
    res = client.get(f"{API}/skins", headers=auth)
    assert res.status_code == 200, res.text
    return {skin["name"]: skin for skin in res.json()}


def owned(client, auth) -> set[str]:
    return {name for name, skin in skins(client, auth).items() if skin["is_earned"]}


def records_owned(client, auth) -> set[str]:
    return {name for name in owned(client, auth) if not name.startswith("eyes")}


def choose(client, auth, skin):
    return client.put(f"{API}/users/me/skin", json={"skin": skin}, headers=auth)


def play_all(session_factory, playlist_id, matches) -> None:
    rate(session_factory, playlist_id, dict.fromkeys(TRACKS, 800), matches=matches)


def test_everyone_starts_with_the_classic_one(client, auth):
    assert owned(client, auth) == {"classic", "eyes"}
    assert earned(Feats()) == []


def test_every_skin_can_be_earned():
    most = Feats(**{f.name: f.type is bool or 10_000 for f in fields(Feats)})
    assert earned(most) == [*SKINS, *EYES]


def test_a_record_earns_skins_for_good(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 4)
    assert records_owned(client, auth) == {"classic"}
    play_all(session_factory, playlist_id, 5)
    assert records_owned(client, auth) == {"classic", "doughnut"}
    play_all(session_factory, playlist_id, 20)
    assert records_owned(client, auth) == {"classic", "doughnut", "glass", "gem", "crown"}
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200
    assert records_owned(client, auth) == {"classic", "doughnut", "glass", "gem", "crown"}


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
    assert not {"cat", "cassette", "summer"} & owned(client, auth)
    with session_factory() as db:
        db.execute(update(Album).where(Album.album_id == 2).values(release_date=date(1985, 8, 31)))
        db.commit()
    assert "summer" in owned(client, auth)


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
    assert (there.duels, there.duels_in_a_day) == (5, 3)
    assert (here.duels, here.duels_in_a_day, here.undecided) == (5, 5, 1)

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


def feats(session_factory, name="lea"):
    with session_factory() as db:
        return SkinService._feats(db, db.scalar(select(AppUser.user_id).where(AppUser.username == name)))


def gold_album(client, who, session_factory, ratings) -> int:
    """The album 1, with these ratings for its songs, in their order on it."""
    album = import_playlist(client, who, ref="https://www.deezer.com/album/1").json()["playlist"]["playlist_id"]
    client.get(f"{API}/playlists/{album}/tracks", headers=who)
    with session_factory() as db:
        songs = db.scalars(
            select(PlaylistTrack).where(PlaylistTrack.playlist_id == album).order_by(PlaylistTrack.position)
        ).all()
        assert len(songs) == len(ratings)
        for song, rating in zip(songs, ratings, strict=True):
            song.elo_rating, song.matches_played, song.wins, song.losses = rating, 5, 3, 2
        refresh_figures(db)
        db.commit()
    return album


def test_an_album_where_every_song_wins(client, auth, deezer, session_factory):
    album = gold_album(client, auth, session_factory, (900, 800, 700, 600))
    assert feats(session_factory).has_all_winners
    with session_factory() as db:
        song = db.scalars(select(PlaylistTrack).where(PlaylistTrack.playlist_id == album)).first()
        song.wins, song.losses = 0, 5
        db.commit()
    assert not feats(session_factory).has_all_winners


def test_the_same_favourite_as_a_friend(client, auth, deezer, session_factory):
    max_ = sign_up(client, "max")
    gold_album(client, auth, session_factory, (900, 800, 700, 600))
    theirs = gold_album(client, max_, session_factory, (900, 600, 700, 800))
    assert not feats(session_factory).has_shared_favourite, "not friends yet"
    befriend(client, auth, max_)
    assert feats(session_factory).has_shared_favourite
    with session_factory() as db:
        db.execute(update(Playlist).where(Playlist.playlist_id == theirs).values(is_hidden=True))
        refresh_figures(db)
        db.commit()
    assert not feats(session_factory).has_shared_favourite, "a hidden ranking tells nothing"


@pytest.mark.parametrize(
    ("result", "gap", "is_upset"),
    [("A", -UPSET, True), ("B+", UPSET, True), ("B", -UPSET, False), ("D", UPSET, False), ("A", 1 - UPSET, False)],
)
def test_an_upset(client, auth, playlist_id, session_factory, result, gap, is_upset):
    play(client, auth, playlist_id, result)
    with session_factory() as db:
        db.execute(update(Comparison).values(rating_a_before=800 + gap, rating_b_before=800))
        db.commit()
    told = feats(session_factory)
    assert (told.has_upset, told.much_better) == (is_upset, int("+" in result))


def test_what_friends_rank_too_counts(client, auth, playlist_id, session_factory):
    people = {name: sign_up(client, name) for name in ("max", "zoe", "tom", "ana", "leo")}
    play_all(session_factory, playlist_id, 5)
    for who in people.values():
        theirs = import_playlist(client, who).json()["playlist"]["playlist_id"]
        play_all(session_factory, theirs, 5)
    assert not {"cherries", "disco"} & owned(client, auth), "strangers"
    befriend(client, auth, people["max"])
    for who in (auth, people["max"]):
        found = owned(client, who)
        assert "heart" in found and "cherries" in found and "disco" not in found
    for name in ("zoe", "tom", "ana"):
        befriend(client, auth, people[name])
    assert "disco" not in owned(client, auth), "with 4 friends"
    befriend(client, auth, people["leo"])
    assert "disco" in owned(client, auth)


def test_a_skin_is_new_until_the_collection_is_opened(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 5)
    for _ in range(2):
        assert {name for name, skin in skins(client, auth).items() if skin["is_new"]} == {"doughnut"}
    assert client.post(f"{API}/skins/seen?kind=records", headers=auth).status_code == 204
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
    assert records_owned(client, guest(client)) == {"classic"}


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
    assert owned(client, auth) == {"classic", "eyes", *SKINS, *EYES}
    assert choose(client, auth, "eyes-lava").json()["eyes_skin"] == "eyes-lava"
    assert choose(client, auth, "holo").status_code == 200
    assert client.delete(f"{API}/skins/all", headers=auth).status_code == 204
    assert owned(client, auth) == mine
    assert client.get(f"{API}/users/me", headers=auth).json()["record_skin"] is None
    assert client.get(f"{API}/users/me", headers=auth).json()["eyes_skin"] is None


def test_the_eyes_wear_their_own_skin(client, auth, session_factory):
    assert choose(client, auth, "eyes-vinyl").status_code == 403
    with session_factory() as db:
        db.add(UserSkin(user_id=db.scalar(select(AppUser.user_id)), skin="eyes-vinyl"))
        db.commit()
    assert client.post(f"{API}/skins/seen?kind=records", headers=auth).status_code == 204
    assert skins(client, auth)["eyes-vinyl"]["is_new"], "shown on another page"
    assert client.post(f"{API}/skins/seen?kind=eyes", headers=auth).status_code == 204
    assert not skins(client, auth)["eyes-vinyl"]["is_new"]
    me = choose(client, auth, "eyes-vinyl").json()
    assert (me["eyes_skin"], me["record_skin"]) == ("eyes-vinyl", None)
    me = choose(client, auth, "eyes").json()
    assert (me["eyes_skin"], me["record_skin"]) == ("eyes", None)


def test_what_earns_the_eyes_is_counted(client, auth, playlist_id, deezer, session_factory):
    for _ in range(3):
        play(client, auth, playlist_id, "A")
    with session_factory() as db:
        for i, duel in enumerate(db.scalars(select(Comparison))):
            duel.created_at = datetime(2026, 1, 9 + i // 2, 12, tzinfo=UTC)
        db.commit()
    gold_album(client, auth, session_factory, (900, 800, 700, 600))
    with session_factory() as db:
        db.execute(update(Album).values(release_date=date(1979, 12, 31)))
        db.commit()
    told = feats(session_factory)
    assert (told.days, told.albums, told.seventies, told.favourites_in_common) == (2, 1, 1, 0)
    assert (told.platinum_artist, told.diamond_decades) == (0, 0)
    with session_factory() as db:
        db.execute(update(PlaylistTrack).values(matches_played=20, wins=20, losses=0, draws=0))
        refresh_figures(db)
        db.commit()
    told = feats(session_factory)
    assert (told.platinum_artist, told.diamond_decades) == (1, 1)
    for name in ("max", "zoe"):
        friend = sign_up(client, name)
        befriend(client, auth, friend)
        gold_album(client, friend, session_factory, (900, 600, 700, 800))
    told = feats(session_factory)
    assert (told.favourites_in_common, told.friends_alike) == (2, 2)


def test_constellation_takes_three_favourites_and_two_friends():
    is_earned = EYES["eyes-night"].is_earned
    assert is_earned(Feats(favourites_in_common=3, friends_alike=2))
    assert not is_earned(Feats(favourites_in_common=5, friends_alike=1))
    assert not is_earned(Feats(favourites_in_common=2, friends_alike=2))


def test_a_record_can_wear_its_own_skin(client, auth, session_factory, playlist_id):
    def dress(skin, headers=auth):
        return client.patch(f"{API}/playlists/{playlist_id}", json={"record_skin": skin}, headers=headers)

    assert dress("holo").status_code == 403, "not earned"
    assert dress("eyes").status_code == 400, "a skin of the eyes"
    assert dress("classic").json()["record_skin"] == "classic"
    with session_factory() as db:
        db.add(UserSkin(user_id=db.scalar(select(AppUser.user_id)), skin="holo"))
        db.commit()
    assert dress("holo").json()["record_skin"] == "holo"
    assert dress("holo", sign_up(client, "max")).status_code == 404, "only its owner chooses"
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["record_skin"] == "holo"
    assert dress(None).json()["record_skin"] is None


def test_a_skin_taken_back_leaves_the_records(client, auth, session_factory, playlist_id, monkeypatch):
    monkeypatch.setattr(get_settings(), "test_mode", True)
    assert client.post(f"{API}/skins/all", headers=auth).status_code == 204
    client.patch(f"{API}/playlists/{playlist_id}", json={"record_skin": "holo"}, headers=auth)
    assert client.delete(f"{API}/skins/all", headers=auth).status_code == 204
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["record_skin"] is None


def dressed(playlist_id, given=None, own=None, has_record=True) -> Dressed:
    return Dressed(playlist_id, own, given, has_record)


def test_one_of_each_gives_different_skins():
    found = ["classic", "neon", "heart", "gem", "crown"]
    records = [dressed(i) for i in range(1, 13)]
    given = [one_of_each(records, found)[r.playlist_id] for r in records]
    assert set(given[:5]) == set(found), "each one once, before any comes back"
    assert max(Counter(given).values()) == 3
    assert all(a != b for a, b in pairwise(given)), "two neighbours differ"


def test_one_of_each_never_changes_by_itself():
    found = ["classic", "neon", "heart", "gem", "crown"]
    records = [dressed(i) for i in range(1, 8)]
    before = one_of_each(records, found)
    again = [dressed(r.playlist_id, before[r.playlist_id]) for r in records]
    assert one_of_each(again, found) == before
    # In another order, with one more, and one gone: those that stay keep theirs.
    after = one_of_each([dressed(99), *reversed(again[1:])], found)
    assert {i: after[i] for i in range(2, 8)} == {i: before[i] for i in range(2, 8)}


def test_a_skin_just_found_replaces_a_repeated_one():
    records = [dressed(i, "classic" if i % 2 else "neon") for i in range(1, 7)]
    after = one_of_each(records, ["classic", "neon", "heart"])
    assert Counter(after.values()) == {"classic": 2, "neon": 2, "heart": 2}
    # With as many skins as records, nothing is repeated: a new one waits.
    assert one_of_each(records[:2], ["classic", "neon", "heart"]) == {1: "classic", 2: "neon"}


def test_a_skin_of_its_own_counts_and_is_not_repeated():
    given = one_of_each([dressed(1, own="neon"), dressed(2), dressed(3)], ["classic", "neon", "heart"])
    assert {given[2], given[3]} == {"classic", "heart"}


def test_a_record_comes_with_a_skin_that_no_other_has():
    records = [dressed(1, "classic"), dressed(2, "neon")]
    coming = [dressed(3, "classic", has_record=False), dressed(4, has_record=False)]
    given = one_of_each([*records, *coming], ["classic", "neon", "heart", "gem"])
    assert (given[1], given[2], {given[3], given[4]}) == ("classic", "neon", {"heart", "gem"})


def test_wearing_one_of_each(client, auth, playlist_id, session_factory):
    play_all(session_factory, playlist_id, 5)
    skins(client, auth)
    assert choose(client, auth, "mixed").json()["record_skin"] == "mixed"
    mine = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    assert mine["record_skin"] is None
    assert mine["mixed_skin"] in records_owned(client, auth)
    # Others see the same one.
    seen = profile(client, sign_up(client, "max"), "lea")
    assert seen["user"]["record_skin"] == "mixed"
    assert [p["mixed_skin"] for p in seen["playlists"]] == [mine["mixed_skin"]]


def test_a_ranking_has_its_skin_from_the_first_duel(client, auth, playlist_id):
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["mixed_skin"] is None
    play(client, auth, playlist_id)
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["mixed_skin"] == "classic"


def test_one_of_each_is_not_for_a_single_record(client, auth, playlist_id):
    res = client.patch(f"{API}/playlists/{playlist_id}", json={"record_skin": "mixed"}, headers=auth)
    assert res.status_code == 400
