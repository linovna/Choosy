"""A song that Deezer puts online again under another number is the same song: `services/recording_service.py`."""

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import event, func, select, update
from test_api import API, import_playlist
from test_profiles import befriend

from app.models import Comparison, FinalComparison, Playlist, PlaylistTrack, Track
from app.services.recording_service import MAX_ASKED, Song, find_replaced


def named(track_id: int, name: int, **more) -> dict:
    """The song that first had the number ``name``, under any number."""
    said = {"title": f"Track {name}", "artist": {"name": f"Artist {name}"}, "isrc": f"FR{name}"}
    return deezer_track(track_id, **said | more)


SONGS = (101, 102, 103, 104)


@pytest.fixture
def playlist_id(client, auth, deezer) -> int:
    deezer.tracks = [named(i, i) for i in SONGS]
    return import_playlist(client, auth).json()["playlist"]["playlist_id"]


def sync(client, auth, playlist_id) -> dict:
    res = client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth)
    assert res.status_code == 200, res.text
    return {kind: [t["track_id"] for t in res.json()[kind]] for kind in ("added", "returned", "gone")}


NOTHING = {"added": [], "returned": [], "gone": []}


def play(client, auth, playlist_id, a, b, result="A", **more):
    body = {"playlist_id": playlist_id, "track_a_id": a, "track_b_id": b, "result": result, **more}
    return client.post(f"{API}/matchups/result", json=body, headers=auth)


def ranked(client, auth, playlist_id) -> dict[int, tuple]:
    rows = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    return {r["track"]["track_id"]: (r["elo_rating"], r["matches_played"], r["wins"], r["position"]) for r in rows}


def history(client, auth, playlist_id) -> dict:
    return client.get(f"{API}/playlists/{playlist_id}/history", headers=auth).json()


def play_a_little(client, auth, playlist_id) -> None:
    for a, b in ((101, 102), (102, 103), (103, 104), (101, 104), (101, 103), (102, 104)):
        assert play(client, auth, playlist_id, a, b).status_code == 200


def without_isrc(session_factory) -> None:
    """As all the songs saved before it was kept."""
    with session_factory() as db:
        db.execute(update(Track).values(isrc=None))
        db.commit()


def test_a_new_number_takes_the_place_of_the_former_one(client, auth, deezer, playlist_id, session_factory):
    play_a_little(client, auth, playlist_id)
    before, curves = ranked(client, auth, playlist_id), history(client, auth, playlist_id)
    figures = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    # The title may be written otherwise: the recording is what counts.
    deezer.tracks = [named(901, 101, title="Track 101 (Remastered)"), *deezer.tracks[1:]]
    deezer.calls.clear()
    assert sync(client, auth, playlist_id) == NOTHING
    assert deezer.calls == ["tracks"], "it costs no request"

    assert ranked(client, auth, playlist_id) == {901 if i == 101 else i: row for i, row in before.items()}
    after = history(client, auth, playlist_id)
    assert after["ratings"].pop("901") == curves["ratings"].pop("101")
    assert after == curves
    now = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    assert {k: v for k, v in now.items() if k != "synced_at"} == {k: v for k, v in figures.items() if k != "synced_at"}
    with session_factory() as db:
        assert db.scalar(select(func.count()).where(PlaylistTrack.track_id == 101)) == 0
        assert db.scalar(select(func.count()).select_from(Comparison)) == 6
    # And again: a number may change more than once.
    deezer.tracks = [named(902, 101), *deezer.tracks[1:]]
    assert sync(client, auth, playlist_id) == NOTHING
    assert ranked(client, auth, playlist_id)[902] == before[101]


def test_another_recording_is_another_song(client, auth, deezer, playlist_id):
    """A live or a remaster of the same name and length has its own ISRC."""
    play_a_little(client, auth, playlist_id)
    deezer.tracks = [named(901, 101, isrc="FRLIVE"), *deezer.tracks[1:]]
    assert sync(client, auth, playlist_id) == {"added": [901], "returned": [], "gone": [101]}
    assert ranked(client, auth, playlist_id)[901][:2] == (800, 0)


def test_an_answer_sent_late_with_the_former_number_counts(client, auth, deezer, playlist_id):
    play_a_little(client, auth, playlist_id)
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    sync(client, auth, playlist_id)
    res = play(client, auth, playlist_id, 101, 102, key="late-answer-1")
    assert res.status_code == 200
    assert ranked(client, auth, playlist_id)[901][1] == 4
    # Changed, then taken back, still with that number.
    changed = play(client, auth, playlist_id, 101, 102, "B", replaces=res.json()["comparison_id"])
    assert changed.status_code == 200
    assert ranked(client, auth, playlist_id)[901][1:3] == (4, 3)
    assert play(client, auth, playlist_id, 101, 901).status_code == 400
    assert play(client, auth, playlist_id, 555, 102).status_code == 404


@pytest.mark.parametrize("says", ["its isrc", "that it is dead", "nothing"])
def test_a_song_saved_before_the_isrc_was_kept(client, auth, deezer, playlist_id, session_factory, says):
    play_a_little(client, auth, playlist_id)
    before = ranked(client, auth, playlist_id)
    without_isrc(session_factory)
    deezer.known[101] = named(101, 101) if says == "its isrc" else named(101, 101, isrc="")
    deezer.dead = {101} if says == "that it is dead" else set()
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    deezer.calls.clear()
    found = sync(client, auth, playlist_id)
    assert deezer.calls == ["tracks", "track"], "only the one that left"
    if says == "nothing":
        assert found == {"added": [901], "returned": [], "gone": [101]}, "in doubt, nothing changes"
    else:
        assert found == NOTHING
        assert ranked(client, auth, playlist_id)[901] == before[101]


def test_deezer_out_of_breath_does_not_stop_the_update(client, auth, deezer, playlist_id, session_factory, monkeypatch):
    without_isrc(session_factory)
    deezer.tracks = [named(901, 101), named(902, 102), *deezer.tracks[2:]]
    monkeypatch.setattr(deezer, "get_track", lambda _i: setattr(deezer, "down", True) or deezer._count("track"))
    assert sync(client, auth, playlist_id) == {"added": [901, 902], "returned": [], "gone": [101, 102]}


def test_an_update_asks_for_a_few_songs_only(client, auth, deezer, playlist_id, session_factory):
    deezer.tracks = [named(i, i) for i in range(201, 221)]
    sync(client, auth, playlist_id)
    without_isrc(session_factory)
    deezer.dead = set(range(201, 221))
    deezer.tracks = [named(i + 100, i) for i in range(201, 221)]
    deezer.calls.clear()
    assert len(sync(client, auth, playlist_id)["gone"]) == 20 - MAX_ASKED
    assert deezer.calls.count("track") == MAX_ASKED


def test_what_left_long_ago_is_found_again(client, auth, deezer, playlist_id, session_factory):
    """The past, before the recordings were known: the duels of the two numbers become those of one song."""
    play_a_little(client, auth, playlist_id)
    deezer.tracks = [named(901, 101, isrc=None), *deezer.tracks[1:]]
    without_isrc(session_factory)
    deezer.known[101] = named(101, 101, isrc=None)
    assert sync(client, auth, playlist_id)["gone"] == [101]
    for other, result in ((102, "A"), (103, "A"), (104, "B")):
        play(client, auth, playlist_id, 901, other, result)
    before = ranked(client, auth, playlist_id)
    assert before[901][1] == 3

    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    deezer.known[101] = named(101, 101)
    assert sync(client, auth, playlist_id) == NOTHING
    after = ranked(client, auth, playlist_id)
    assert after[901][1:3] == (6, 5)
    assert {i: row for i, row in after.items() if i != 901} == {i: row for i, row in before.items() if i != 901}
    shown = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    assert (shown["nb_comparisons"], shown["nb_tracks"]) == (9, 4)
    # The next answer computes everything again from the nine duels: 101 won nearly all of them.
    play(client, auth, playlist_id, 902 - 1, 102)
    best = max(ranked(client, auth, playlist_id).items(), key=lambda row: row[1][0])
    assert best[0] == 901
    with session_factory() as db:
        assert db.scalar(select(Playlist.since_refit)) == 0


def test_a_removed_song_comes_back_under_its_new_number(client, auth, deezer, playlist_id):
    play_a_little(client, auth, playlist_id)
    before = ranked(client, auth, playlist_id)
    client.delete(f"{API}/playlists/{playlist_id}/tracks/101", headers=auth)
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    assert sync(client, auth, playlist_id) == {"added": [], "returned": [901], "gone": []}
    assert ranked(client, auth, playlist_id) == {901 if i == 101 else i: row for i, row in before.items()}


def test_two_numbers_that_met_stay_two_songs(client, auth, deezer, playlist_id):
    """The same recording twice in a playlist, from a single and from an album: they played against each other."""
    deezer.tracks = [*deezer.tracks, named(901, 101)]
    assert sync(client, auth, playlist_id)["added"] == [901]
    play(client, auth, playlist_id, 101, 901)
    before = ranked(client, auth, playlist_id)
    deezer.tracks = deezer.tracks[1:]
    assert sync(client, auth, playlist_id)["gone"] == [101]
    assert ranked(client, auth, playlist_id)[901][:3] == before[901][:3]


def test_everyone_who_ranks_the_same_music_keeps_it_in_common(client, auth, deezer, playlist_id, session_factory):
    max_ = sign_up(client, "max")
    befriend(client, auth, max_)
    theirs = import_playlist(client, max_).json()["playlist"]["playlist_id"]
    play_a_little(client, auth, playlist_id)
    play_a_little(client, max_, theirs)
    before = ranked(client, max_, theirs)
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    sync(client, auth, playlist_id)
    assert ranked(client, max_, theirs) == {901 if i == 101 else i: row for i, row in before.items()}
    # Their phone does not know yet.
    assert play(client, max_, theirs, 101, 102).status_code == 200
    assert sync(client, max_, theirs) == NOTHING


def test_an_album_put_online_again(client, auth, deezer, session_factory):
    """The songs of an album come without their ISRC: one more request, only when some of them changed."""
    deezer.tracks = [named(i, i, isrc=None) for i in SONGS]
    album = import_playlist(client, auth, ref="https://www.deezer.com/album/7").json()["playlist"]["playlist_id"]
    max_ = sign_up(client, "max")
    theirs = import_playlist(client, max_, ref="https://www.deezer.com/album/7").json()["playlist"]["playlist_id"]
    play_a_little(client, auth, album)
    before = ranked(client, auth, album)
    deezer.dead = {*SONGS}
    deezer.tracks = [named(i + 800, i, isrc=None) for i in SONGS]
    deezer.calls.clear()
    assert sync(client, auth, album) == NOTHING
    assert deezer.calls == ["album", "album tracks", *["track"] * 4]
    assert ranked(client, auth, album) == {i + 800: row for i, row in before.items()}
    assert ranked(client, max_, theirs).keys() == {i + 800 for i in SONGS}
    shown = client.get(f"{API}/albums/7", headers=auth).json()
    assert [t["track"]["track_id"] for t in shown["tracks"]] == [i + 800 for i in SONGS]


def test_the_final_follows(client, auth, deezer, playlist_id, session_factory):
    with session_factory() as db:
        user_id = db.scalar(select(Playlist.user_id).where(Playlist.playlist_id == playlist_id))
        db.add_all(
            FinalComparison(user_id=user_id, track_a_id=a, track_b_id=b, result="A")
            for a, b in ((101, 102), (103, 101), (103, 104))
        )
        db.commit()
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    sync(client, auth, playlist_id)
    pairs = select(FinalComparison.track_a_id, FinalComparison.track_b_id).order_by(FinalComparison.comparison_id)
    with session_factory() as db:
        assert db.execute(pairs).all() == [(901, 102), (103, 901), (103, 104)]


def test_the_final_keeps_a_number_that_another_ranking_shows(client, auth, deezer, playlist_id, session_factory):
    import_playlist(client, auth, ref="https://www.deezer.com/album/7")
    with session_factory() as db:
        user_id = db.scalar(select(Playlist.user_id).where(Playlist.playlist_id == playlist_id))
        db.add(FinalComparison(user_id=user_id, track_a_id=101, track_b_id=102, result="A"))
        db.commit()
    deezer.tracks = [named(901, 101), *deezer.tracks[1:]]
    assert sync(client, auth, playlist_id) == NOTHING
    with session_factory() as db:
        assert db.scalar(select(FinalComparison.track_a_id)) == 101


# --- which song is which ---


def song(track_id: int, isrc: str | None = None, title: str = "Song", seconds: int = 200, **more) -> Song:
    return Song(track_id, isrc, title, "Someone", seconds, **more)


@pytest.mark.parametrize(
    ("former", "present", "added", "found"),
    [
        ([song(1, "A")], [song(2, "A"), song(3, "B")], {2, 3}, {1: 2}),
        ([song(1, "A")], [song(2, "A"), song(3, "A")], {3}, {1: 3}),  # the one that just came
        ([song(1, "A")], [song(2, "A"), song(3, "A")], {2, 3}, {}),  # which one?
        ([song(1, "A")], [song(2)], {2}, {}),
        ([song(1), song(5, "A")], [song(2, "A")], {2}, {5: 2}),  # not known to be dead
        ([song(1, is_dead=True)], [song(2, "A", seconds=202)], {2}, {1: 2}),
        ([song(1, is_dead=True)], [song(2, "A", seconds=203)], {2}, {}),
        ([song(1, is_dead=True)], [song(2, title="Song (Live)")], {2}, {}),
        ([song(1, is_dead=True)], [song(2), song(3)], {2, 3}, {}),
        ([song(1, is_dead=True), song(4, is_dead=True)], [song(2)], {2}, {}),
        ([song(1, is_dead=True), song(4, "A")], [song(2, "A")], {2}, {4: 2}),
        ([song(1, is_dead=True)], [song(2)], set(), {}),  # the ranking showed both
        ([song(1, is_dead=True, is_shown=False)], [song(2)], set(), {1: 2}),
    ],
)
def test_which_song_is_which(former, present, added, found):
    assert find_replaced(former, present, added) == found


def test_a_whole_playlist_takes_a_few_statements(client, auth, deezer, playlist_id, session_factory):
    deezer.tracks = [named(i, i) for i in range(101, 201)]
    sync(client, auth, playlist_id)
    play_a_little(client, auth, playlist_id)
    before = ranked(client, auth, playlist_id)
    sent = []
    event.listen(session_factory.kw["bind"], "before_cursor_execute", lambda _c, _cur, sql, *_: sent.append(sql))
    deezer.tracks = [named(i + 1000, i) for i in range(101, 201)]
    assert sync(client, auth, playlist_id) == NOTHING
    assert len(sent) <= 40
    assert ranked(client, auth, playlist_id) == {i + 1000: row for i, row in before.items()}
