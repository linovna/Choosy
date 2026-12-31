import time
from datetime import UTC, datetime, timedelta

import pytest
from conftest import deezer_track, preview_url, refresh_figures, sign_up
from sqlalchemy import event, select, update

from app.core import config
from app.core.security import NO_PASSWORD, verify_password
from app.core.usernames import FIRST_WORDS
from app.models import AppUser, Comparison, Playlist, PlaylistTrack, Track
from app.services import demo_service, preview_service
from app.services.matchmaking_service import MatchmakingService
from app.services.matchup_service import ANSWERS
from app.services.preview_service import expires_at
from app.services.rating_service import Ranking, Tally, TrackRating, refit

API = "/api/v1"


def import_playlist(client, auth, overwrite=False, ref="https://www.deezer.com/fr/playlist/12345?utm=x"):
    return client.post(f"{API}/playlists/import", json={"link": ref, "overwrite": overwrite}, headers=auth)


def play(client, auth, playlist_id, result="A") -> tuple[dict, dict]:
    pair = client.get(f"{API}/matchups/next", params={"playlist_id": playlist_id}, headers=auth).json()
    res = client.post(
        f"{API}/matchups/result",
        json={
            "playlist_id": playlist_id,
            "track_a_id": pair["track_a"]["track"]["track_id"],
            "track_b_id": pair["track_b"]["track"]["track_id"],
            "result": result,
        },
        headers=auth,
    )
    assert res.status_code == 200, res.text
    return pair, res.json()


# --- accounts ---


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_protected_routes_need_a_valid_token(client):
    assert client.get(f"{API}/playlists").status_code == 401
    assert client.get(f"{API}/playlists", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_login_ignores_email_case_and_rejects_bad_password(client, auth):
    login = lambda email, pw: client.post(f"{API}/auth/login", json={"email": email, "password": pw})  # noqa: E731
    assert login("LEA@Example.com", "password123").status_code == 200
    assert login("lea@example.com", "wrong-password").status_code == 401


def test_duplicate_account_is_a_conflict(client, auth):
    body = {"email": "lea@example.com", "password": "password123"}
    assert client.post(f"{API}/auth/register", json=body).status_code == 409


def test_the_given_username_tells_nothing_of_the_email(client):
    for name in ("nina", "theo"):
        res = client.post(f"{API}/auth/register", json={"email": f"{name}@example.com", "password": "password123"})
        # Signing up signs in.
        headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
        assert client.get(f"{API}/users/me", headers=headers).json()["username"].split()[0] in FIRST_WORDS


def test_production_refuses_a_default_secret(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", "change-me")
    config.get_settings.cache_clear()
    with pytest.raises(RuntimeError):
        config.get_settings()
    monkeypatch.undo()
    config.get_settings.cache_clear()


def test_production_refuses_the_test_mode(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("TEST_MODE", "true")
    config.get_settings.cache_clear()
    with pytest.raises(RuntimeError, match="TEST_MODE"):
        config.get_settings()
    monkeypatch.undo()
    config.get_settings.cache_clear()


# --- import ---


def test_import_reports_what_was_left_out(client, auth, deezer):
    deezer.tracks = [
        deezer_track(1),
        deezer_track(2, preview=""),
        deezer_track(1),
        deezer_track(-5, title="My own mp3"),
    ]
    body = import_playlist(client, auth).json()
    assert body["status"] == "imported"
    assert body["playlist"]["nb_tracks"] == 2
    assert body["playlist"]["duration_sec"] == 400
    assert [s["title"] for s in body["skipped"]] == ["Track 1", "My own mp3"]
    assert [s["title"] for s in body["without_preview"]] == ["Track 2"]


def test_importing_twice_asks_before_overwriting(client, auth, playlist_id):
    play(client, auth, playlist_id)
    again = import_playlist(client, auth).json()
    assert again["status"] == "exists"
    assert again["playlist"]["nb_comparisons"] == 1

    fresh = import_playlist(client, auth, overwrite=True).json()
    assert fresh["status"] == "imported"
    assert fresh["playlist"]["nb_comparisons"] == 0
    assert len(client.get(f"{API}/playlists", headers=auth).json()) == 1


def test_failed_overwrite_keeps_the_playlist(client, auth, deezer, playlist_id):
    deezer.down = True
    assert import_playlist(client, auth, overwrite=True).status_code == 502
    assert len(client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()) == 4


@pytest.mark.parametrize("ref", ["https://www.deezer.com/playlist/12345", "https://www.deezer.com/album/12345"])
def test_an_empty_answer_never_replaces_a_ranking(client, auth, deezer, ref):
    playlist_id = import_playlist(client, auth, ref=ref).json()["playlist"]["playlist_id"]
    play(client, auth, playlist_id)
    before = ranking(client, auth, playlist_id)
    deezer.tracks = []
    if "playlist" in ref:  # an album already known is not asked again
        assert import_playlist(client, auth, overwrite=True, ref=ref).status_code == 400
    assert client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth).status_code == 400
    assert ranking(client, auth, playlist_id) == before


def test_unreadable_playlist_reference(client, auth, deezer):
    assert import_playlist(client, auth, ref="hello").status_code == 400


# --- ranking ---


def expire_previews(session_factory, minutes: float = -1) -> None:
    with session_factory() as db:
        for track in db.scalars(select(Track)):
            track.preview_url = preview_url(track.track_id, minutes)
        db.commit()


def test_duels_do_not_call_deezer_while_previews_are_valid(client, auth, deezer, playlist_id):
    deezer.calls.clear()
    for _ in range(30):
        play(client, auth, playlist_id)
    assert deezer.calls == []


def test_one_call_renews_every_preview(client, auth, deezer, playlist_id, session_factory):
    expire_previews(session_factory)
    deezer.tracks = [deezer_track(i) for i in (101, 102, 103, 104)]
    deezer.calls.clear()
    for _ in range(10):
        pair, _ = play(client, auth, playlist_id)
        assert expires_at(pair["track_a"]["track"]["preview_url"]) > time.time() + 600
    assert deezer.calls == ["tracks"]


def test_a_track_gone_from_the_deezer_playlist_is_renewed_alone(client, auth, deezer, playlist_id, session_factory):
    expire_previews(session_factory)
    deezer.tracks = [deezer_track(i) for i in (102, 103, 104)]
    deezer.calls.clear()
    for _ in range(2):
        assert client.get(f"{API}/tracks/101/preview", headers=auth).status_code == 200
    assert deezer.calls == ["tracks", "track"]


def test_a_track_that_lost_its_cover_takes_that_of_the_same_recording(client, auth, deezer):
    hole = {"id": 1, "title": "Album", "cover_big": "https://covers.test/images/cover//500x500.jpg"}
    lost = [deezer_track(i, preview="", readable=False, isrc=f"FR{i}", album=hole) for i in (101, 102)]
    deezer.tracks = [*lost, deezer_track(103, preview="", isrc="FR103")]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    deezer.calls.clear()
    for _ in range(3):
        play(client, auth, playlist_id)
    assert deezer.calls == ["tracks", "isrc FR101", "isrc FR102"], "once, and not for a preview alone"
    rows = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    media = {r["track"]["track_id"]: r["track"] for r in rows}
    assert media[101]["cover_url"] == "https://covers.test/900.jpg"
    assert media[101]["title"] == "Track 101" and media[101]["preview_url"]
    assert media[103]["preview_url"] is None


def test_deezer_is_asked_once_when_a_track_came_out(client, auth, deezer, playlist_id):
    deezer.calls.clear()
    for _ in range(2):
        res = client.get(f"{API}/tracks/101/release", headers=auth)
        assert res.json() == {"release_date": "1999-10-12"}
    assert deezer.calls == ["track"]
    rows = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    assert {r["track"]["track_id"]: r["track"]["release_date"] for r in rows}[101] == "1999-10-12"
    sync(client, auth, playlist_id)
    assert client.get(f"{API}/tracks/101/release", headers=auth).json()["release_date"] == "1999-10-12"
    assert client.get(f"{API}/tracks/999/release", headers=auth).status_code == 404


def test_previews_left_out_by_deezer_come_back(client, auth, deezer, session_factory):
    deezer.tracks = [deezer_track(i, preview="") for i in (101, 102, 103, 104)]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    deezer.calls.clear()
    for _ in range(3):
        pair, saved = play(client, auth, playlist_id)
        assert pair["track_a"]["track"]["preview_url"] is None
        assert saved["next"] is None, "asked for with its own request, which may wait for Deezer"
    assert deezer.calls == ["tracks"], "not at every duel"

    deezer.tracks = [deezer_track(i) for i in (101, 102, 103, 104)]
    preview_service._refreshed_at.clear()
    pair, _ = play(client, auth, playlist_id)
    assert pair["track_a"]["track"]["preview_url"] and pair["track_b"]["track"]["preview_url"]
    assert deezer.calls == ["tracks"] * 2


def test_an_empty_answer_does_not_erase_a_preview_that_plays(client, auth, deezer, playlist_id, session_factory):
    deezer.tracks = [deezer_track(i, preview="") for i in (101, 102, 103, 104)]
    assert client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth).status_code == 200
    with session_factory() as db:
        assert all(db.scalars(select(Track.preview_url)))


def test_duel_works_when_deezer_is_down(client, auth, deezer, playlist_id, session_factory):
    expire_previews(session_factory)
    deezer.down = True
    pair, _ = play(client, auth, playlist_id)
    assert pair["track_a"]["track"]["cover_url"]


def test_after_a_failure_deezer_is_left_alone_for_a_while(client, auth, deezer, playlist_id, session_factory):
    expire_previews(session_factory)
    deezer.down = True
    play(client, auth, playlist_id)
    deezer.down = False
    deezer.calls.clear()
    play(client, auth, playlist_id)
    assert deezer.calls == []


def test_winner_goes_first_and_progress_moves(client, auth, playlist_id):
    pair, result = play(client, auth, playlist_id, "B")
    assert result["rating_b_after"] > result["rating_b_before"]
    tracks = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    assert tracks[0]["track"]["track_id"] == pair["track_b"]["track"]["track_id"]
    assert tracks[0]["wins"] == 1
    body = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    assert body["nb_comparisons"] == 1
    assert body["placement_progress"] == pytest.approx(2 / 20)  # two of the 4 x 5 placement matches


def test_every_track_settles(client, auth, playlist_id):
    for _ in range(20):
        play(client, auth, playlist_id)
    body = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    assert body["placement_progress"] == 1


def test_records_are_counted_on_the_profile(client, auth, playlist_id, session_factory):
    """The track that played least decides, and each ranking counts once, for its best record."""
    me = client.get(f"{API}/users/me", headers=auth).json()["code"]
    for least, record in ((4, None), (5, "gold"), (9, "gold"), (10, "platinum"), (20, "diamond")):
        with session_factory() as db:
            for i, pt in enumerate(db.query(PlaylistTrack).filter_by(playlist_id=playlist_id)):
                pt.matches_played = pt.wins = least + 30 * (i > 0)
            refresh_figures(db)
            db.commit()
        assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_rounds"] == least
        body = client.get(f"{API}/profiles", params={"code": me}, headers=auth).json()
        assert body["records"] == {name: int(name == record) for name in ("diamond", "platinum", "gold")}


def test_removing_a_track_keeps_its_duels(client, auth, playlist_id, session_factory):
    pair, _ = play(client, auth, playlist_id)
    gone = pair["track_a"]["track"]["track_id"]
    res = client.delete(f"{API}/playlists/{playlist_id}/tracks/{gone}", headers=auth)
    assert res.status_code == 200
    assert res.json()["nb_tracks"] == 3
    assert res.json()["duration_sec"] == 600
    with session_factory() as db:
        assert len(db.scalars(select(Comparison)).all()) == 1, "the opponent's rating comes from this duel"
    assert client.delete(f"{API}/playlists/{playlist_id}/tracks/{gone}", headers=auth).status_code == 404


# --- update from Deezer ---


def sync(client, auth, playlist_id) -> dict:
    res = client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth)
    assert res.status_code == 200, res.text
    body = res.json()
    return body | {kind: [t["track_id"] for t in body[kind]] for kind in ("added", "returned", "gone")}


def ranking(client, auth, playlist_id) -> dict[int, dict]:
    """Without the ties, which depend on the other tracks there."""
    rows = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    return {r["track"]["track_id"]: {k: v for k, v in r.items() if k not in ("track", "tie_group")} for r in rows}


def test_update_keeps_the_ranking_and_follows_deezer(client, auth, deezer, playlist_id):
    for _ in range(6):
        play(client, auth, playlist_id)
    before = ranking(client, auth, playlist_id)
    everything = deezer.tracks
    deezer.calls.clear()

    deezer.tracks = [*everything[1:], deezer_track(105, duration=100)]
    body = sync(client, auth, playlist_id)
    assert (body["added"], body["returned"], body["gone"]) == ([105], [], [101])
    assert body["playlist"]["nb_tracks"] == 4
    assert body["playlist"]["duration_sec"] == 700
    assert body["playlist"]["nb_comparisons"] == 6
    assert deezer.calls == ["tracks"], "one request per update"
    after = ranking(client, auth, playlist_id)
    assert after.pop(105)["elo_rating"] == 800
    # The first track left: the others move up in the list of Deezer, and only there.
    assert after == {i: before[i] | {"position": before[i]["position"] - 1} for i in (102, 103, 104)}

    deezer.tracks = everything
    body = sync(client, auth, playlist_id)
    assert (body["added"], body["returned"], body["gone"]) == ([], [101], [105])
    assert ranking(client, auth, playlist_id) == before, "the returning track has its rating back"


def test_hidden_tracks_are_out_of_duels_and_progress(client, auth, deezer, playlist_id):
    deezer.tracks = deezer.tracks[:2]
    sync(client, auth, playlist_id)
    for _ in range(5):
        pair, _ = play(client, auth, playlist_id)
        assert {pair[s]["track"]["track_id"] for s in ("track_a", "track_b")} == {101, 102}
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["placement_progress"] == 1


def test_what_left_deezer_still_explains_the_ratings_and_shows_nowhere(
    client, auth, deezer, playlist_id, session_factory
):
    """Its duels still say who its opponents are, so its rating goes on moving with theirs: it is as right as the others
    if it comes back. Whatever is counted or shown leaves it out."""
    deezer.tracks = [deezer_track(i) for i in range(101, 109)]
    sync(client, auth, playlist_id)
    for a, b in ((101, 102), (102, 103), (103, 104), (104, 105), (105, 106), (106, 107), (107, 108), (101, 108)):
        answer(client, auth, playlist_id, a, b, "A")

    def saved() -> dict[int, float]:
        with session_factory() as db:
            rows = select(PlaylistTrack.track_id, PlaylistTrack.elo_rating)
            return {i: r for i, r in db.execute(rows.where(PlaylistTrack.playlist_id == playlist_id))}

    before, everything = saved(), deezer.tracks
    deezer.tracks = everything[1:]
    assert sync(client, auth, playlist_id)["gone"] == [101]
    assert saved() == before, "an update changes no rating"
    for a, b in ((102, 104), (102, 105), (102, 106), (103, 106)):  # a whole round
        answer(client, auth, playlist_id, a, b, "A+")
    assert saved()[101] > before[101], "it beat the one that now wins"

    history = client.get(f"{API}/playlists/{playlist_id}/history", headers=auth).json()
    shown = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
    ids = {str(i) for i in range(102, 109)}
    assert history["ratings"].keys() == ids and {str(i) for i in ranking(client, auth, playlist_id)} == ids
    assert history["duels"][-1] == shown["nb_comparisons"] == 12, "the duels were played: they stay"
    assert (shown["nb_tracks"], shown["nb_rounds"]) == (7, 2)

    deezer.tracks = everything
    now = saved()
    assert sync(client, auth, playlist_id)["returned"] == [101]
    assert ranking(client, auth, playlist_id)[101]["elo_rating"] == now[101]


def test_update_brings_back_a_removed_track_still_on_deezer(client, auth, deezer, playlist_id):
    for _ in range(6):
        play(client, auth, playlist_id)
    before = ranking(client, auth, playlist_id)
    client.delete(f"{API}/playlists/{playlist_id}/tracks/101", headers=auth)
    assert client.get(f"{API}/tracks/101/preview", headers=auth).status_code == 404
    body = sync(client, auth, playlist_id)
    assert (body["added"], body["returned"], body["gone"]) == ([], [101], [])
    assert ranking(client, auth, playlist_id) == before

    client.delete(f"{API}/playlists/{playlist_id}/tracks/101", headers=auth)
    deezer.tracks = deezer.tracks[1:]
    body = sync(client, auth, playlist_id)
    assert (body["added"], body["returned"], body["gone"]) == ([], [], []), "removed on Deezer too: gone for good"


def test_update_keeps_the_title_chosen_here(client, auth, playlist_id):
    client.patch(f"{API}/playlists/{playlist_id}", json={"title": "Mine"}, headers=auth)
    assert sync(client, auth, playlist_id)["playlist"]["title"] == "Mine"


LONG_AGO = datetime(2026, 1, 1, tzinfo=UTC)


def dates(session_factory, model) -> dict[str, bool]:
    """Which dates moved since they were set to LONG_AGO; then sets them back."""
    names = [n for n in ("synced_at", "updated_at") if hasattr(model, n)]
    with session_factory() as db:
        row = db.scalar(select(model))
        moved = {n: getattr(row, n).replace(tzinfo=UTC) != LONG_AGO for n in names}
        db.execute(update(model).values({n: LONG_AGO for n in names}))
        db.commit()
    return moved


def test_playlist_dates(client, auth, playlist_id, session_factory):
    dates(session_factory, Playlist)
    play(client, auth, playlist_id)
    assert dates(session_factory, Playlist) == {"synced_at": False}
    client.patch(f"{API}/playlists/{playlist_id}", json={"title": "Mine"}, headers=auth)
    assert dates(session_factory, Playlist) == {"synced_at": False}
    body = sync(client, auth, playlist_id)
    assert not body["playlist"]["synced_at"].startswith("2026-01-01")
    assert dates(session_factory, Playlist)["synced_at"], "even when nothing changed on Deezer"


def test_account_date_ignores_sign_ins(client, auth, session_factory):
    dates(session_factory, AppUser)
    client.post(f"{API}/auth/login", json={"email": "lea@example.com", "password": "password123"})
    assert dates(session_factory, AppUser) == {"updated_at": False}
    client.patch(f"{API}/users/me", json={"username": "lou"}, headers=auth)
    assert dates(session_factory, AppUser) == {"updated_at": True}


def test_a_duel_on_screen_counts_even_if_its_track_just_left(client, auth, deezer, playlist_id):
    deezer.tracks = deezer.tracks[1:]
    sync(client, auth, playlist_id)
    answer = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A"}
    assert client.post(f"{API}/matchups/result", json=answer, headers=auth).status_code == 200
    client.delete(f"{API}/playlists/{playlist_id}/tracks/102", headers=auth)
    assert client.post(f"{API}/matchups/result", json=answer, headers=auth).status_code == 404


def test_failed_update_changes_nothing(client, auth, deezer, playlist_id):
    before = ranking(client, auth, playlist_id)
    deezer.down = True
    assert client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth).status_code == 502
    assert ranking(client, auth, playlist_id) == before


def refitted(session_factory) -> dict[int, float]:
    """The ratings that the duels of the database give, from scratch."""
    with session_factory() as db:
        tallies = [
            Tally(c.playlist_id, c.track_a_id, c.track_b_id, ANSWERS[c.result])
            for c in db.scalars(select(Comparison).where(Comparison.result != "S"))
        ]
        ranking_ = Ranking({track_id: TrackRating() for track_id in db.scalars(select(Track.track_id))})
    refit(ranking_, tallies, sweeps=50)
    return {track_id: track.rating for track_id, track in ranking_.tracks.items()}


def test_ratings_can_be_rebuilt_from_the_history(client, auth, deezer, playlist_id, session_factory):
    for result in ["A", "B", "D", "A+", "S", "B+"] * 3:
        play(client, auth, playlist_id, result)
    client.delete(f"{API}/playlists/{playlist_id}/tracks/101", headers=auth)
    deezer.tracks = [*deezer.tracks[2:], deezer_track(105)]
    sync(client, auth, playlist_id)
    for result in ["A", "B", "D", "A+", "B"]:
        play(client, auth, playlist_id, result)

    ratings = refitted(session_factory)
    for track_id, row in ranking(client, auth, playlist_id).items():
        assert row["elo_rating"] == pytest.approx(ratings[track_id], abs=40)


def answer(client, auth, playlist_id, a, b, result="A") -> int:
    body = {"playlist_id": playlist_id, "track_a_id": a, "track_b_id": b, "result": result}
    return client.post(f"{API}/matchups/result", json=body, headers=auth).json()["comparison_id"]


def undo(client, auth, comparison_id) -> int:
    return client.delete(f"{API}/matchups/{comparison_id}", headers=auth).status_code


def figures(rows: dict[int, dict]) -> dict[int, tuple[int, ...]]:
    return {i: tuple(row[key] for key in ("matches_played", "wins", "losses", "draws")) for i, row in rows.items()}


@pytest.mark.parametrize("result", ["A+", "A", "D", "B", "B+"])
def test_undoing_a_duel_leaves_no_trace(client, auth, playlist_id, session_factory, result):
    answer(client, auth, playlist_id, 101, 102)
    before = ranking(client, auth, playlist_id)
    last = answer(client, auth, playlist_id, 102, 103, result)
    assert ranking(client, auth, playlist_id) != before

    assert undo(client, auth, last) == 200
    after, ratings = ranking(client, auth, playlist_id), refitted(session_factory)
    assert figures(after) == figures(before)
    for track_id, row in after.items():
        assert row["elo_rating"] == pytest.approx(ratings[track_id], abs=1)
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_comparisons"] == 1
    assert undo(client, auth, last) == 404, "already undone"


def test_duels_are_undone_from_the_last_one(client, auth, playlist_id):
    start = ranking(client, auth, playlist_id)
    duels = [answer(client, auth, playlist_id, *pair) for pair in ((101, 102), (102, 103), (103, 104))]
    before = ranking(client, auth, playlist_id)
    assert undo(client, auth, duels[0]) == 409
    assert ranking(client, auth, playlist_id) == before
    assert [undo(client, auth, duel) for duel in reversed(duels)] == [200, 200, 200]
    after = ranking(client, auth, playlist_id)
    assert figures(after) == figures(start)
    assert {row["elo_rating"] for row in after.values()} == {800}


def test_much_better_counts_as_a_win_and_moves_more(client, auth, playlist_id):
    def gain(result: str) -> float:
        body = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": result}
        res = client.post(f"{API}/matchups/result", json=body, headers=auth).json()
        assert ranking(client, auth, playlist_id)[101]["wins"] == 1
        assert undo(client, auth, res["comparison_id"]) == 200
        return res["rating_a_after"] - res["rating_a_before"]

    assert gain("A+") > 1.5 * gain("A") > 0


def test_an_answer_just_given_can_become_much_better(client, auth, playlist_id, session_factory):
    def send(result, pair=(101, 102), headers=auth, **more):
        body = {"playlist_id": playlist_id, "track_a_id": pair[0], "track_b_id": pair[1], "result": result, **more}
        return client.post(f"{API}/matchups/result", json=body, headers=headers)

    first = send("A").json()
    second = send("A+", replaces=first["comparison_id"]).json()
    assert second["rating_a_before"] == first["rating_a_before"]
    assert second["rating_a_after"] > first["rating_a_after"]
    assert second["nb_comparisons"] == 1
    assert figures(ranking(client, auth, playlist_id))[101] == (1, 1, 0, 0)
    with session_factory() as db:
        assert [c.result for c in db.scalars(select(Comparison))] == ["A+"]

    # Refused as a whole: what was there stays.
    before = ranking(client, auth, playlist_id)
    assert send("A+", pair=(102, 103), replaces=second["comparison_id"]).status_code == 400
    assert send("A+", headers=sign_up(client, "max"), replaces=second["comparison_id"]).status_code == 404
    assert ranking(client, auth, playlist_id) == before
    send("A", pair=(103, 104))
    assert send("A+", replaces=second["comparison_id"]).status_code == 409


def test_a_skipped_duel_changes_nothing_and_its_pair_waits(client, auth, playlist_id, session_factory):
    before = ranking(client, auth, playlist_id)
    pair, res = play(client, auth, playlist_id, "S")
    assert res["rating_a_after"] == res["rating_a_before"]
    assert ranking(client, auth, playlist_id) == before
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_comparisons"] == 0
    skipped = {pair[side]["track"]["track_id"] for side in ("track_a", "track_b")}
    for _ in range(20):
        duel = next_duel(client, auth, playlist_id)
        assert {duel[side]["track"]["track_id"] for side in ("track_a", "track_b")} != skipped
    assert undo(client, auth, res["comparison_id"]) == 200
    with session_factory() as db:
        assert db.scalars(select(Comparison)).all() == []


def test_an_answer_tells_what_the_ranking_then_shows(client, auth, deezer):
    """To the point and at each duel: those that end a round, where all the ratings are computed again, included."""
    deezer.tracks = [deezer_track(i) for i in range(1, 13)]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]

    def shown() -> dict[int, tuple]:
        rows = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
        return {r["track"]["track_id"]: (i, r["elo_rating"], r["matches_played"]) for i, r in enumerate(rows, 1)}

    before = shown()
    for result in ["A", "B+", "D", "A+", "B", "S"] * 5:
        pair, res = play(client, auth, playlist_id, result)
        after, move = shown(), res["move"]
        a, b = (pair[side]["track"]["track_id"] for side in ("track_a", "track_b"))
        if result == "S":
            assert move is None
            continue
        if result != "D":
            assert move["track_id"] == (a if result[0] == "A" else b)
        around = {p["track"]["track_id"]: p for p in move["around"]}
        for i, p in around.items():
            assert (p["place"], p["elo_rating"], p["matches_played"]) == after[i]
            assert (p["place_before"], p["rating_before"]) == before[i][:2]
        place = after[move["track_id"]][0]
        assert around.keys() == {i for i in after if abs(after[i][0] - place) <= 3} | {a, b}
        before = after


def test_an_answer_made_stronger_still_tells_the_whole_move(client, auth, playlist_id):
    for pair in ((101, 102), (102, 103), (103, 104)):
        answer(client, auth, playlist_id, *pair)
    before = ranking(client, auth, playlist_id)
    body = {"playlist_id": playlist_id, "track_a_id": 104, "track_b_id": 101, "result": "A"}
    first = client.post(f"{API}/matchups/result", json=body, headers=auth).json()
    second = client.post(
        f"{API}/matchups/result", json=body | {"result": "A+", "replaces": first["comparison_id"]}, headers=auth
    ).json()
    moved = {p["track"]["track_id"]: p for p in second["move"]["around"]}[104]
    assert (moved["place_before"], moved["rating_before"]) == (4, before[104]["elo_rating"])
    assert moved["elo_rating"] == ranking(client, auth, playlist_id)[104]["elo_rating"] > first["rating_a_after"]


def test_a_skipped_track_stays_away_then_comes_back(client, auth, deezer, session_factory):
    """Never played among settled tracks, it would otherwise be the next one to place, again and again."""
    deezer.tracks = [deezer_track(i) for i in range(1, 25)]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    with session_factory() as db:
        for pt in db.scalars(select(PlaylistTrack).where(PlaylistTrack.track_id > 1)):
            pt.matches_played, pt.wins = 6, 6
        refresh_figures(db)
        db.commit()
    answer(client, auth, playlist_id, 1, 2, "S")
    sides = lambda pair: {pair[s]["track"]["track_id"] for s in ("track_a", "track_b")}  # noqa: E731
    seen = [sides(play(client, auth, playlist_id)[0]) for _ in range(9)]
    assert not any(pair & {1, 2} for pair in seen)
    assert any(1 in sides(play(client, auth, playlist_id)[0]) for _ in range(6))


def test_an_answer_brings_the_next_duel(client, auth, deezer, playlist_id, session_factory):
    body = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A", "first_heard": "B"}
    following = client.post(f"{API}/matchups/result", json=body, headers=auth).json()["next"]
    assert following["track_a"]["track"]["preview_url"]
    with session_factory() as db:
        assert db.scalar(select(Comparison.first_heard)) == "B"
        db.execute(update(Track).values(preview_url=preview_url(1, minutes=-5)))
        db.commit()
    deezer.calls.clear()
    assert client.post(f"{API}/matchups/result", json=body, headers=auth).json()["next"] is None
    assert deezer.calls == [], "the answer does not wait for Deezer"


def test_an_answer_sent_twice_counts_once(client, auth, playlist_id):
    body = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A", "key": "made-by-a-phone"}
    send = lambda headers=auth, **more: client.post(f"{API}/matchups/result", json=body | more, headers=headers)  # noqa: E731
    first, again = send().json(), send().json()
    # What it changed is told once: by then, the ranking may have moved on.
    assert first == again | {"next": first["next"], "move": first["move"]}
    assert again["nb_comparisons"] == 1
    assert figures(ranking(client, auth, playlist_id))[101] == (1, 1, 0, 0)

    better = {"result": "A+", "replaces": first["comparison_id"], "key": "much-better"}
    assert send(**better).json()["comparison_id"] == send(**better).json()["comparison_id"]
    assert figures(ranking(client, auth, playlist_id))[101] == (1, 1, 0, 0)

    # The keys of two phones have nothing to do with each other.
    max_ = sign_up(client, "max")
    other = import_playlist(client, max_).json()["playlist"]["playlist_id"]
    assert send(max_, playlist_id=other).json()["nb_comparisons"] == 1


def test_duels_ready_ahead_do_not_repeat_the_songs_of_those_before(client, auth, deezer):
    deezer.tracks = [deezer_track(i) for i in range(1, 13)]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    sides = lambda duel: tuple(duel[s]["track"]["track_id"] for s in ("track_a", "track_b"))  # noqa: E731
    text = lambda pair: "-".join(map(str, pair))  # noqa: E731

    line = [sides(next_duel(client, auth, playlist_id))]
    for _ in range(2):
        params = {"playlist_id": playlist_id, "waiting": [text(pair) for pair in line]}
        line.append(sides(client.get(f"{API}/matchups/next", params=params, headers=auth).json()))
    assert len({track_id for pair in line for track_id in pair}) == 6
    for _ in range(10):
        a, b = line.pop(0)
        body = {"playlist_id": playlist_id, "track_a_id": a, "track_b_id": b, "result": "A"}
        waiting = [text(pair) for pair in line]
        res = client.post(f"{API}/matchups/result", json=body | {"waiting": waiting}, headers=auth).json()
        line.append(sides(res["next"]))
        assert len({track_id for pair in line for track_id in pair}) == 6


def test_the_pause_counts_the_duels_ready_ahead(client, auth, playlist_id):
    """It comes before the first duel of a dose, not again before the one after, asked for with that one on screen."""

    def ahead(*waiting):
        params = {"playlist_id": playlist_id, "waiting": waiting}
        return client.get(f"{API}/matchups/next", params=params, headers=auth).json()

    for _ in range(12):
        if (duel := ahead())["dose_done"]:
            break
        play(client, auth, playlist_id)
    assert duel["dose_done"]
    assert not ahead("-".join(str(duel[side]["track"]["track_id"]) for side in ("track_a", "track_b")))["dose_done"]


def test_a_recent_track_may_wait(client, auth, playlist_id):
    params = {"playlist_id": playlist_id, "waiting": "4464705112-3000000001"}
    assert client.get(f"{API}/matchups/next", params=params, headers=auth).status_code == 200


@pytest.mark.parametrize("waiting", ["1", "a-b", "1-2-3", "1-2;"])
def test_what_is_not_a_duel_is_refused(client, auth, playlist_id, waiting):
    params = {"playlist_id": playlist_id, "waiting": waiting}
    assert client.get(f"{API}/matchups/next", params=params, headers=auth).status_code == 422


def test_the_ranking_tells_what_the_duels_do_not_say_yet(client, auth, playlist_id, session_factory):
    rows = lambda: client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()  # noqa: E731
    assert {row["tie_group"] for row in rows()} == {None}, "nothing was played"
    answer(client, auth, playlist_id, 101, 102, "D")
    [first, second, *others] = sorted(rows(), key=lambda row: -row["matches_played"])
    assert first["tie_group"] == second["tie_group"] is not None
    assert {row["tie_group"] for row in others} == {None}
    assert first["doubt"] < others[0]["doubt"]

    def set_ratings(ratings: list[float], played: int) -> None:
        with session_factory() as db:
            for pt, rating in zip(db.scalars(select(PlaylistTrack)), ratings, strict=True):
                pt.elo_rating, pt.doubt, pt.matches_played = rating, 20, played
                pt.wins, pt.losses, pt.draws = played, 0, 0
            refresh_figures(db)
            db.commit()

    set_ratings([2000, 800, 790, 810], played=4)
    assert rows()[0]["one_in"] is None, "some tracks are still being placed"
    set_ratings([2000, 800, 790, 810], played=5)
    assert rows()[0]["one_in"] > 20
    assert [row["one_in"] for row in rows()[1:]] == [None] * 3
    set_ratings([1000, 900, 800, 700], played=5)
    assert rows()[0]["one_in"] is None


def test_both_sides_are_drawn(client, auth, playlist_id):
    """The track that is due first is not always on the left."""
    answer(client, auth, playlist_id, 101, 102)
    answer(client, auth, playlist_id, 102, 103)
    lefts = [next_duel(client, auth, playlist_id)["track_a"]["track"]["track_id"] for _ in range(60)]
    assert 10 < lefts.count(104) < 50


def test_after_a_year_the_old_duels_are_put_away_but_the_ratings_stay(client, auth, playlist_id, session_factory):
    duels = [answer(client, auth, playlist_id, *pair, "A+") for pair in ((101, 102), (102, 103), (103, 104))]
    before = ranking(client, auth, playlist_id)
    with session_factory() as db:
        for duel in db.scalars(select(Comparison)):
            duel.created_at -= timedelta(days=400)
        db.scalar(select(Playlist)).period_started_at -= timedelta(days=400)
        db.commit()
    answer(client, auth, playlist_id, 101, 104, "A")
    last = answer(client, auth, playlist_id, 102, 104, "A")
    with session_factory() as db:
        playlist = db.scalar(select(Playlist))
        assert (playlist.put_away_up_to, playlist.nb_comparisons) == (duels[-1], 5), "closed once"
    after = ranking(client, auth, playlist_id)
    assert list(after) == list(before)
    assert after[103]["elo_rating"] == pytest.approx(before[103]["elo_rating"], abs=60)
    assert undo(client, auth, last) == 200
    assert undo(client, auth, duels[-1]) == 409, "put away"


def next_duel(client, auth, playlist_id) -> dict:
    return client.get(f"{API}/matchups/next", params={"playlist_id": playlist_id}, headers=auth).json()


def play_a_dose(client, auth, playlist_id) -> int:
    """Plays until the app suggests something else; returns the last duel."""
    last = 0
    for _ in range(10):
        pair = next_duel(client, auth, playlist_id)
        if pair["dose_done"]:
            return last
        last = answer(client, auth, playlist_id, *(pair[side]["track"]["track_id"] for side in ("track_a", "track_b")))
    raise AssertionError("the dose never ends")


def test_a_dose_ends_and_the_next_duel_opens_another(client, auth, playlist_id):
    last = play_a_dose(client, auth, playlist_id)
    assert next_duel(client, auth, playlist_id)["dose_done"]
    assert undo(client, auth, last) == 200
    assert not next_duel(client, auth, playlist_id)["dose_done"]
    play_a_dose(client, auth, playlist_id)

    play(client, auth, playlist_id)
    assert not next_duel(client, auth, playlist_id)["dose_done"]


def duels_before_a_pause(client, auth, playlist_id) -> int:
    for played in range(25):
        if next_duel(client, auth, playlist_id)["dose_done"]:
            return played
        play(client, auth, playlist_id)
    raise AssertionError("no pause")


def test_the_very_first_set_is_short_and_the_next_ones_are_whole(client, auth, deezer):
    deezer.tracks = [deezer_track(i) for i in range(101, 113)]
    first, second = (
        import_playlist(client, auth, ref=f"https://www.deezer.com/playlist/{i}").json()["playlist"]["playlist_id"]
        for i in (1, 2)
    )
    assert duels_before_a_pause(client, auth, first) == 6
    # Whoever keeps going ends the dose of this ranking.
    play(client, auth, first)
    assert duels_before_a_pause(client, auth, first) >= 5
    assert duels_before_a_pause(client, auth, second) >= 11


def test_a_dose_is_forgotten_after_a_break(client, auth, playlist_id, session_factory):
    play_a_dose(client, auth, playlist_id)
    for minutes, done in ((50, True), (20, False)):
        with session_factory() as db:
            for duel in db.query(Comparison):
                duel.created_at -= timedelta(minutes=minutes)
            db.commit()
        assert next_duel(client, auth, playlist_id)["dose_done"] is done


def send_answer(client, auth, playlist_id, a=101, b=102):
    body = {"playlist_id": playlist_id, "track_a_id": a, "track_b_id": b, "result": "A"}
    return client.post(f"{API}/matchups/result", json=body, headers=auth)


def test_an_answer_comes_back_with_the_next_duel(client, auth, playlist_id):
    """It leads through a whole dose, with the figures of the playlist, without another request."""
    pair, played = next_duel(client, auth, playlist_id), 0
    while not pair["dose_done"]:
        res = send_answer(client, auth, playlist_id, *(pair[s]["track"]["track_id"] for s in ("track_a", "track_b")))
        played += 1
        page = client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()
        assert res.json()["nb_comparisons"] == played
        assert all(
            res.json()[figure] == page[figure] for figure in ("placement_progress", "nb_rounds", "record_progress")
        )
        pair = res.json()["next"]
        shown = ranking(client, auth, playlist_id)
        for side in ("track_a", "track_b"):
            assert pair[side]["elo_rating"] == shown[pair[side]["track"]["track_id"]]["elo_rating"]
    assert 1 < played <= 4


def test_an_answer_does_not_wait_for_previews(client, auth, deezer, playlist_id, session_factory):
    expire_previews(session_factory)
    deezer.calls.clear()
    body = send_answer(client, auth, playlist_id).json()
    assert body["next"] is None and body["nb_comparisons"] == 1
    assert deezer.calls == []
    assert next_duel(client, auth, playlist_id)["track_a"]["track"]["preview_url"]
    assert send_answer(client, auth, playlist_id).json()["next"]


def test_an_answer_is_saved_even_without_a_next_duel(client, auth, playlist_id, monkeypatch):
    def broken(*_args, **_kwargs):
        raise RuntimeError

    monkeypatch.setattr(MatchmakingService, "select_matchup", broken)
    res = send_answer(client, auth, playlist_id)
    assert res.status_code == 200
    assert res.json()["comparison_id"] and res.json()["next"] is None
    assert client.get(f"{API}/playlists/{playlist_id}", headers=auth).json()["nb_comparisons"] == 1


def test_a_duel_costs_few_queries_whatever_the_history(client, auth, deezer, session_factory):
    """Each one is a trip to the database, at every click."""
    deezer.tracks = [deezer_track(i) for i in range(1, 61)]
    playlist_id = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    for _ in range(3):
        play(client, auth, playlist_id)

    queries = []
    with session_factory() as db:
        engine = db.get_bind()
    event.listen(engine, "after_cursor_execute", lambda _conn, _cursor, sql, *_: queries.append(sql))
    next_duel(client, auth, playlist_id)
    assert len(queries) <= 6, queries
    queries.clear()
    assert send_answer(client, auth, playlist_id, 1, 2).json()["next"]
    assert len(queries) <= 15, queries


def test_playlists_are_private(client, auth, playlist_id):
    other = sign_up(client, "max")
    assert client.get(f"{API}/playlists", headers=other).json() == []
    client.patch(f"{API}/playlists/{playlist_id}", json={"is_hidden": True}, headers=auth)
    for method, path in [
        ("GET", f"/playlists/{playlist_id}"),
        ("GET", f"/playlists/{playlist_id}/tracks"),
        ("DELETE", f"/playlists/{playlist_id}"),
        ("POST", f"/playlists/{playlist_id}/sync"),
        ("DELETE", f"/playlists/{playlist_id}/tracks/101"),
        ("GET", f"/matchups/next?playlist_id={playlist_id}"),
    ]:
        assert client.request(method, API + path, headers=other).status_code == 404, path


def test_deleting_a_playlist_with_history(client, auth, playlist_id):
    play(client, auth, playlist_id)
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200
    assert client.get(f"{API}/playlists", headers=auth).json() == []


# --- demo ---


def test_demo_gives_a_guest_with_a_playlist(client, deezer):
    res = client.post(f"{API}/auth/demo")
    assert res.status_code == 201
    headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    assert client.get(f"{API}/users/me", headers=headers).json()["is_guest"] is True
    assert client.patch(f"{API}/users/me", json={"email": "a@example.com"}, headers=headers).status_code == 403
    assert len(client.get(f"{API}/playlists", headers=headers).json()) == 1


def test_demo_gives_its_playlists_in_the_order_of_the_settings(client, deezer, monkeypatch):
    monkeypatch.setattr(config.get_settings(), "demo_playlist_ids", [777, 888, 999])
    headers = {"Authorization": f"Bearer {client.post(f'{API}/auth/demo').json()['access_token']}"}
    lists = client.get(f"{API}/playlists", headers=headers).json()
    assert [p["deezer_id"] for p in lists] == [777, 888, 999]


@pytest.mark.parametrize("first", ["tracks", "duel"])
def test_the_tracks_of_the_demo_wait_until_someone_opens_the_list(client, deezer, session_factory, first):
    headers = guest(client)
    [playlist] = client.get(f"{API}/playlists", headers=headers).json()
    assert (playlist["nb_tracks"], playlist["duration_sec"], playlist["placement_progress"]) == (4, 800, 0)
    assert deezer.calls == ["playlist"]
    with session_factory() as db:
        assert db.scalars(select(Track)).all() == []

    # A duplicate is only found when the tracks come.
    deezer.tracks = [*deezer.tracks, deezer.tracks[0]]
    playlist_id = playlist["playlist_id"]
    if first == "duel":
        play(client, headers, playlist_id)
    assert sorted(ranking(client, headers, playlist_id)) == [101, 102, 103, 104]
    assert client.get(f"{API}/playlists/{playlist_id}", headers=headers).json()["nb_tracks"] == 4
    play(client, headers, playlist_id)
    play(client, guest(client), playlist_id + 1)
    assert deezer.calls == ["playlist", "tracks"], "asked once for everyone"


def test_a_demo_list_can_be_opened_again_after_a_failure(client, deezer, monkeypatch):
    headers = guest(client)
    url = f"{API}/playlists/{client.get(f'{API}/playlists', headers=headers).json()[0]['playlist_id']}/tracks"
    deezer.down = True
    assert client.get(url, headers=headers).status_code == 502
    deezer.down = False
    monkeypatch.setattr(demo_service, "DEMO_RETRY_SECONDS", 0)  # the failure is remembered for a while
    assert len(client.get(url, headers=headers).json()) == 4


def test_demo_leaves_no_account_when_deezer_is_down(client, deezer, session_factory):
    deezer.down = True
    assert client.post(f"{API}/auth/demo").status_code == 502
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == []


def test_old_guests_are_purged_but_not_real_accounts(client, auth, deezer, session_factory):
    client.post(f"{API}/auth/demo")
    with session_factory() as db:
        db.execute(update(AppUser).values(created_at=datetime.now(UTC) - timedelta(days=3)))
        db.commit()
    client.post(f"{API}/auth/demo")
    with session_factory() as db:
        users = db.scalars(select(AppUser)).all()
    assert sorted(u.is_guest for u in users) == [False, True]


def guest(client) -> dict[str, str]:
    return {"Authorization": f"Bearer {client.post(f'{API}/auth/demo').json()['access_token']}"}


NEW_ACCOUNT = {"email": "Nina@Example.com", "password": "password123"}


def test_a_guest_becomes_an_account_and_keeps_everything(client, deezer, session_factory):
    headers = guest(client)
    playlist_id = client.get(f"{API}/playlists", headers=headers).json()[0]["playlist_id"]
    play(client, headers, playlist_id)
    before = ranking(client, headers, playlist_id)

    res = client.post(f"{API}/auth/convert", json=NEW_ACCOUNT, headers=headers)
    assert res.status_code == 200, res.text
    new = {"Authorization": f"Bearer {res.json()['access_token']}"}
    me = client.get(f"{API}/users/me", headers=new).json()
    assert (me["email"], me["is_guest"]) == ("nina@example.com", False)
    assert me["username"].split()[0] in FIRST_WORDS

    with session_factory() as db:
        db.execute(update(AppUser).values(created_at=datetime.now(UTC) - timedelta(days=3)))
        db.commit()
    guest(client)  # purges the old guests
    res = client.post(f"{API}/auth/login", json={"email": "nina@example.com", "password": "password123"})
    signed_in = {"Authorization": f"Bearer {res.json()['access_token']}"}
    assert ranking(client, signed_in, playlist_id) == before


@pytest.mark.parametrize("password", ["", "!", "password123"])
def test_no_password_opens_a_guest_account(password):
    assert verify_password(password, NO_PASSWORD) is False


def test_conversion_refusals(client, auth, deezer):
    assert client.post(f"{API}/auth/convert", json=NEW_ACCOUNT).status_code == 401
    assert client.post(f"{API}/auth/convert", json=NEW_ACCOUNT, headers=auth).status_code == 403
    headers = guest(client)
    taken = client.post(f"{API}/auth/convert", json=NEW_ACCOUNT | {"email": "lea@example.com"}, headers=headers)
    assert taken.status_code == 409
    assert client.get(f"{API}/users/me", headers=headers).json()["is_guest"] is True


def test_demo_status(client):
    assert client.get(f"{API}/auth/demo").json() == {"enabled": True, "test_accounts": []}


def test_guests_share_one_copy_of_the_playlist(client, deezer):
    for _ in range(5):
        assert client.post(f"{API}/auth/demo").status_code == 201
    assert deezer.calls == ["playlist"], "the tracks wait until someone opens it"


def test_demo_remembers_a_failure_and_survives_with_an_old_list(client, deezer, monkeypatch):
    deezer.down = True
    assert client.post(f"{API}/auth/demo").status_code == 502
    deezer.down = False
    assert client.post(f"{API}/auth/demo").status_code == 502, "not asked again at once"
    demo_service._demo_failures.clear()
    assert client.post(f"{API}/auth/demo").status_code == 201
    monkeypatch.setattr(demo_service, "DEMO_CACHE_SECONDS", 0)
    deezer.down = True
    assert client.post(f"{API}/auth/demo").status_code == 201


def test_finds_the_songs_of_ones_own_music(client, auth, deezer):
    deezer.tracks = [deezer_track(i, title=t) for i, t in ((1, "Été 90"), (2, "Cet été"), (3, "Hiver"))]
    mine = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    songs = lambda q, headers=auth: client.get(f"{API}/playlists/songs", params={"q": q}, headers=headers).json()  # noqa: E731
    assert songs("ete") == [{"playlist_id": mine, "title": "Été 90", "artist": "Artist 1", "place": None}]
    assert songs("  ") == songs("zzz") == [], "nothing to look for, and nothing found"
    pair, _ = play(client, auth, mine)
    winner = pair["track_a"]["track"]
    [found] = songs(winner["title"])
    assert (found["title"], found["place"]) == (winner["title"], 1)
    assert songs("ete", sign_up(client, "tom")) == [], "nobody else's"
    client.delete(f"{API}/playlists/{mine}/tracks/1", headers=auth)
    assert [s["title"] for s in songs("ete")] == ["Cet été"], "not one taken out of the ranking"


def test_track_preview(client, auth, playlist_id):
    assert client.get(f"{API}/tracks/101/preview").status_code == 401
    assert client.get(f"{API}/tracks/101/preview", headers=auth).json()["preview_url"]
    assert client.get(f"{API}/tracks/999/preview", headers=auth).status_code == 404
