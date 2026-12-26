"""The step that divides the rankings several people shared, on rankings put back in the state it finds."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import delete, func, select, text, update
from test_accounts import delete_account
from test_albums import ALBUM
from test_api import API, answer, import_playlist, ranking
from test_social import my_id

from app.models import Comparison, Invite, InviteAnswer, Playlist, PlaylistTrack, PlaylistVoice

STEP = Path(__file__).parents[1] / "alembic/versions/20261226_0026_each_their_own.py"
TRACKS = range(1, 6)


def divide(db) -> None:
    spec = spec_from_file_location("each_their_own", STEP)
    step = module_from_spec(spec)
    spec.loader.exec_module(step)
    step.divide(db.connection())
    db.execute(text("DROP TABLE playlist_member"))
    db.commit()


def rank(client, headers, *pairs, ref=ALBUM) -> int:
    playlist_id = import_playlist(client, headers, ref=ref).json()["playlist"]["playlist_id"]
    for a, b, *result in pairs:
        answer(client, headers, playlist_id, a, b, *result)
    return playlist_id


def join(db, playlist_id: int, user_id: int, *, own: int, stays: bool = True, keeps: bool = False) -> None:
    """As if someone had played the duels of their ranking ``own`` in that of someone else. ``stays``: did not leave.
    ``keeps``: they still have their own, now without any duel."""
    voice = PlaylistVoice(playlist_id=playlist_id, user_id=user_id)
    db.add(voice)
    db.flush()
    db.execute(
        update(Comparison).where(Comparison.playlist_id == own).values(playlist_id=playlist_id, voice_id=voice.voice_id)
    )
    if not keeps:
        db.execute(delete(Playlist).where(Playlist.playlist_id == own))
    if stays:
        db.execute(
            text("INSERT INTO playlist_member (playlist_id, user_id) VALUES (:playlist, :person)"),
            {"playlist": playlist_id, "person": user_id},
        )


@pytest.fixture
def shared_state(session_factory):
    with session_factory() as db:
        db.execute(
            text(
                "CREATE TABLE playlist_member (playlist_id INTEGER, user_id INTEGER, "
                "joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
            )
        )
        db.commit()


@pytest.fixture
def people(client, auth, deezer, monkeypatch) -> dict[str, dict[str, str]]:
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    return {"lea": auth, **{name: sign_up(client, name) for name in ("max", "zoe", "tom", "ana")}}


def shown(client, headers) -> list[dict]:
    return client.get(f"{API}/playlists", headers=headers).json()


def assert_same(ranking_, expected) -> None:
    assert ranking_.keys() == expected.keys()
    for track_id, row in ranking_.items():
        other = expected[track_id]
        assert [row[k] for k in ("matches_played", "wins", "losses", "draws")] == [
            other[k] for k in ("matches_played", "wins", "losses", "draws")
        ]
        assert row["elo_rating"] == pytest.approx(other["elo_rating"], abs=4), track_id


LEA = [(1, 2), (2, 3), (3, 4, "A+"), (4, 5), (1, 5), (1, 3, "D"), (2, 4, "S")]
MAX = [(5, 1), (5, 2, "A+"), (4, 3), (2, 1), (5, 3), (4, 1)]


@pytest.mark.parametrize("ref", [ALBUM, "https://www.deezer.com/playlist/12345"])
def test_each_leaves_with_their_duels(client, people, session_factory, shared_state, ref):
    lea, max_, zoe, tom, ana = people.values()
    leas = rank(client, lea, *LEA, ref=ref)
    maxs = rank(client, max_, *MAX, ref=ref)
    expected = {"lea": ranking(client, lea, leas), "max": ranking(client, max_, maxs)}
    history = client.get(f"{API}/playlists/{maxs}/history", headers=max_).json()
    left, gone = (rank(client, who, (3, 1), (3, 2), ref=ref) for who in (tom, ana))
    with session_factory() as db:
        join(db, leas, my_id(client, max_), own=maxs)
        join(db, leas, my_id(client, tom), own=left, stays=False)
        join(db, leas, my_id(client, ana), own=gone, stays=False)
        # Added, but never played.
        db.execute(
            text("INSERT INTO playlist_member (playlist_id, user_id) VALUES (:p, :u)"),
            {"p": leas, "u": my_id(client, zoe)},
        )
        db.commit()
    assert delete_account(client, ana).status_code == 204
    with session_factory() as db:
        divide(db)
        assert db.scalar(select(func.count()).select_from(Comparison)) == len(LEA) + len(MAX)
        assert db.scalar(select(func.count()).select_from(PlaylistVoice)) == 2

    [of_lea] = shown(client, lea)
    assert of_lea["playlist_id"] == leas and of_lea["nb_comparisons"] == len(LEA) - 1
    assert_same(ranking(client, lea, leas), expected["lea"])
    [of_max] = shown(client, max_)
    assert (of_max["title"], of_max["nb_tracks"], of_max["is_hidden"]) == (of_lea["title"], 5, False)
    assert_same(ranking(client, max_, of_max["playlist_id"]), expected["max"])
    drawn = client.get(f"{API}/playlists/{of_max['playlist_id']}/history", headers=max_).json()
    assert drawn["duels"] == history["duels"]
    for track_id, line in history["ratings"].items():
        assert drawn["ratings"][track_id] == pytest.approx(line, abs=4)
    [of_zoe] = shown(client, zoe)
    assert (of_zoe["nb_comparisons"], len(ranking(client, zoe, of_zoe["playlist_id"]))) == (0, 5)
    assert shown(client, tom) == []
    # Each goes on from there.
    answer(client, max_, of_max["playlist_id"], 5, 4)
    assert shown(client, max_)[0]["nb_comparisons"] == len(MAX) + 1


@pytest.mark.parametrize(("theirs_hidden", "own_hidden"), [(False, False), (True, False), (False, True)])
def test_a_member_who_had_their_own(client, people, session_factory, shared_state, deezer, theirs_hidden, own_hidden):
    """What was played on both sides is one history, and nothing hidden shows."""
    lea, max_ = people["lea"], people["max"]
    leas = rank(client, lea, *LEA)
    maxs = rank(client, max_, *MAX)
    with session_factory() as db:
        join(db, leas, my_id(client, max_), own=maxs, keeps=True)
        for playlist_id, is_hidden in ((leas, theirs_hidden), (maxs, own_hidden)):
            db.execute(update(Playlist).where(Playlist.playlist_id == playlist_id).values(is_hidden=is_hidden))
        # A song that the ranking of Max lacks.
        db.execute(delete(PlaylistTrack).where(PlaylistTrack.playlist_id == maxs, PlaylistTrack.track_id == 3))
        db.commit()
    for pair in ((5, 4), (2, 1)):
        answer(client, max_, maxs, *pair)
    with session_factory() as db:
        divide(db)
    [own] = shown(client, max_)
    assert own["playlist_id"] == maxs and own["nb_comparisons"] == len(MAX) + 2
    assert own["is_hidden"] is (theirs_hidden or own_hidden)
    assert shown(client, lea)[0]["is_hidden"] is theirs_hidden
    # Out of sight, like a song that left: an update brings it back with its duels.
    assert set(ranking(client, max_, maxs)) == {1, 2, 4, 5}
    client.post(f"{API}/playlists/{maxs}/sync", headers=max_)
    assert ranking(client, max_, maxs)[3]["matches_played"] == 2


def test_the_links_of_a_member_lead_to_their_own(client, people, session_factory, shared_state):
    lea, max_, zoe = people["lea"], people["max"], people["zoe"]
    leas, maxs = rank(client, lea, *LEA), rank(client, max_, *MAX)
    max_id, tom_id = my_id(client, max_), my_id(client, people["tom"])
    zoes = rank(client, zoe, *MAX)
    zoe_id = my_id(client, zoe)
    with session_factory() as db:
        join(db, leas, max_id, own=maxs)
        join(db, leas, zoe_id, own=zoes, keeps=True)
        for token, playlist_id, user_id in (
            ("from-lea", leas, my_id(client, lea)),
            ("from-max", leas, max_id),
            ("from-zoe", leas, zoe_id),
            ("own-of-zoe", zoes, zoe_id),
            ("from-tom-who-left", leas, tom_id),
        ):
            db.add(Invite(token=token, playlist_id=playlist_id, user_id=user_id, befriends=False))
        db.flush()
        for token, user_id in (("from-zoe", tom_id), ("from-zoe", max_id), ("own-of-zoe", max_id)):
            db.add(InviteAnswer(token=token, user_id=user_id))
        db.commit()
    with session_factory() as db:
        divide(db)
        owners = dict(
            db.execute(
                select(Invite.token, Playlist.user_id).join(Playlist, Playlist.playlist_id == Invite.playlist_id)
            )
            .tuples()
            .all()
        )
        assert owners == {"from-lea": my_id(client, lea), "from-max": max_id, "own-of-zoe": zoe_id}
        # Two links of Zoe became the same one, which keeps the answers of both.
        assert db.execute(select(InviteAnswer.token, InviteAnswer.user_id).order_by(InviteAnswer.user_id)).all() == [
            ("own-of-zoe", max_id),
            ("own-of-zoe", tom_id),
        ]
    assert client.get(f"{API}/invites/from-max").json()["sender"]["username"] == "max"
