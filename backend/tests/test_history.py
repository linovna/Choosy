"""The ratings along the duels, as the page of a playlist draws them."""

from conftest import sign_up
from test_api import API, answer, undo
from test_profiles import hide

from app.services import history_service
from app.services.history_service import Stay, curve


def history(client, who, playlist_id):
    res = client.get(f"{API}/playlists/{playlist_id}/history", headers=who)
    assert res.status_code == 200, res.text
    return res.json()


def test_a_track_moves_at_its_duels_and_drifts_between_them():
    stays = [Stay(2, 800, 900), Stay(5, 920, 1000)]
    assert curve(stays, now=1010, moments=8) == [800, 800, 900, 910, 920, 1000, 1005, 1010]
    assert curve([Stay(1, 800, 900)], now=890, moments=2) == [800, 890]


def test_the_curves_end_on_the_ranking(client, auth, playlist_id):
    assert history(client, auth, playlist_id) == {"duels": [], "dates": [], "ratings": {}}
    answer(client, auth, playlist_id, 101, 104, "S")  # changes nothing
    for a, b, result in ((101, 102, "A+"), (102, 103, "B"), (101, 103, "D")):
        last = answer(client, auth, playlist_id, a, b, result)
    skipped = answer(client, auth, playlist_id, 101, 104, "S")

    shown = history(client, auth, playlist_id)
    assert shown["duels"] == [0, 1, 2, 3] and len(shown["dates"]) == 4
    ranking = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=auth).json()
    now = {str(r["track"]["track_id"]): round(r["elo_rating"]) for r in ranking if r["matches_played"]}
    assert {track_id: ratings[-1] for track_id, ratings in shown["ratings"].items()} == now
    assert {ratings[0] for ratings in shown["ratings"].values()} == {800}
    assert shown["ratings"]["103"][1] == 800  # its first duel is the second

    assert undo(client, auth, skipped) == undo(client, auth, last) == 200
    assert history(client, auth, playlist_id)["duels"] == [0, 1, 2]
    assert client.delete(f"{API}/playlists/{playlist_id}/tracks/102", headers=auth).status_code == 200
    shown = history(client, auth, playlist_id)
    assert shown["duels"] == [0, 1, 2] and shown["ratings"].keys() == {"101", "103"}


def test_a_long_history_keeps_few_moments(client, auth, playlist_id, monkeypatch):
    monkeypatch.setattr(history_service, "MOST_MOMENTS", 3)
    for i in range(7):
        answer(client, auth, playlist_id, 101, 102 + i % 3, "A")
    shown = history(client, auth, playlist_id)
    assert shown["duels"] == [0, 3, 6, 7]
    assert {len(ratings) for ratings in shown["ratings"].values()} == {4}


def test_thousands_of_songs_have_fewer_moments():
    assert [history_service.moments_for(n) for n in (0, 12, 800, 1200, 4000)] == [150, 150, 150, 100, 60]


def test_whoever_sees_the_ranking_sees_how_it_moved(client, auth, playlist_id):
    max_ = sign_up(client, "max")
    answer(client, auth, playlist_id, 101, 102, "A")
    assert history(client, max_, playlist_id) == history(client, auth, playlist_id)
    hide(client, auth, playlist_id)
    assert client.get(f"{API}/playlists/{playlist_id}/history", headers=max_).status_code == 404
