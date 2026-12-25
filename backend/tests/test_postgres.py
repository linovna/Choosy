"""What only shows with several connections at once. Runs when TEST_DATABASE_URL names an empty PostgreSQL database."""

from collections import Counter
from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import POSTGRES_URL, sign_up
from sqlalchemy import func, select
from test_accounts import delete_account
from test_albums import ALBUM
from test_api import API, NEW_ACCOUNT, guest, import_playlist
from test_covers import picture
from test_profiles import rate

from app.models import AppUser, Comparison, PlaylistCover, PlaylistTrack, UserPhoto

pytestmark = pytest.mark.skipif(not POSTGRES_URL, reason="needs PostgreSQL")


def together(action, times=8) -> Counter:
    with ThreadPoolExecutor(times) as pool:
        return Counter(r.status_code for r in pool.map(action, range(times)))


def test_demos_started_together(client, deezer):
    assert together(lambda _: client.post(f"{API}/auth/demo")) == {201: 8}


def test_the_same_import_sent_several_times(client, auth, deezer):
    assert together(lambda _: import_playlist(client, auth)) == {200: 8}
    assert len(client.get(f"{API}/playlists", headers=auth).json()) == 1


def test_people_importing_the_same_tracks_in_another_order(client, deezer):
    people = [sign_up(client, f"user{i}") for i in range(6)]
    tracks = deezer.tracks

    def run(i):
        deezer.tracks = tracks[::-1] if i % 2 else tracks
        return import_playlist(client, people[i], ref=f"https://www.deezer.com/playlist/{i + 1}")

    assert together(run, 6) == {200: 6}


def test_answers_given_together_all_count(client, auth, playlist_id, session_factory):
    duel = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A"}
    swapped = duel | {"track_a_id": 102, "track_b_id": 101}
    codes = together(lambda i: client.post(f"{API}/matchups/result", json=swapped if i % 2 else duel, headers=auth))
    assert codes == {200: 8}
    with session_factory() as db:
        played = db.scalars(select(PlaylistTrack.matches_played).where(PlaylistTrack.track_id.in_((101, 102))))
        assert list(played) == [8, 8]
        assert db.scalar(select(func.count()).select_from(Comparison)) == 8


def test_an_email_taken_at_the_same_moment(client):
    account = {"email": "lea@example.com", "password": "password123"}
    assert together(lambda _: client.post(f"{API}/auth/register", json=account)) == {201: 1, 409: 7}


def test_a_guest_is_converted_once(client, deezer, session_factory):
    headers = guest(client)

    def run(i):
        account = NEW_ACCOUNT | {"email": f"n{i}@example.com"}
        return client.post(f"{API}/auth/convert", json=account, headers=headers)

    codes = together(run, 4)
    assert codes[200] == 1 and set(codes) <= {200, 401, 403}
    with session_factory() as db:
        assert len(db.scalars(select(AppUser)).all()) == 1


def test_an_account_deleted_during_its_duels(client, auth, playlist_id, session_factory):
    duel = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 102, "result": "A"}

    def run(i):
        if i == 4:
            return delete_account(client, auth)
        return client.post(f"{API}/matchups/result", json=duel, headers=auth)

    codes = together(run)
    assert codes[204] == 1 and set(codes) <= {200, 204, 401, 404}
    with session_factory() as db:
        assert db.scalars(select(AppUser)).all() == db.scalars(select(Comparison)).all() == []


def test_an_account_deleted_several_times_at_once(client, auth):
    codes = together(lambda _: delete_account(client, auth))
    assert codes[204] >= 1 and set(codes) <= {204, 401}


def test_covers_sent_together_leave_one(client, auth, playlist_id, session_factory):
    url = f"{API}/playlists/{playlist_id}/cover"
    assert together(lambda _: client.put(url, content=picture(), headers=auth)) == {200: 8}
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(PlaylistCover)) == 1


def test_photos_sent_together_leave_one(client, auth, session_factory):
    url = f"{API}/users/me/photo"
    assert together(lambda _: client.put(url, content=picture(), headers=auth)) == {200: 8}
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(UserPhoto)) == 1


def test_the_limit_holds_for_attempts_sent_together(client):
    body = {"email": "a@example.com", "password": "x"}
    assert together(lambda _: client.post(f"{API}/auth/login", json=body), 30) == {401: 20, 429: 10}


def test_a_number_too_large_is_refused(client, auth):
    assert client.get(f"{API}/playlists/{10**25}", headers=auth).status_code == 422


def test_the_people_of_an_album_change_together(client, deezer, session_factory):
    """Each hides their ranking, closes their profile, starts over, plays or leaves. The fixture then counts again."""
    people = []
    for i in range(10):
        headers = sign_up(client, f"fan{i}")
        ranking = import_playlist(client, headers, ref=ALBUM).json()["playlist"]["playlist_id"]
        rate(session_factory, ranking, {101: 900, 102: 800, 103: 700, 104: 600})
        people.append((headers, ranking))

    def run(i):
        headers, ranking = people[i % 10]
        duel = {"playlist_id": ranking, "track_a_id": 101, "track_b_id": 102, "result": "A"}
        actions = (
            lambda: client.patch(f"{API}/playlists/{ranking}", json={"is_hidden": i < 10}, headers=headers),
            lambda: client.patch(f"{API}/users/me", json={"visibility": "private"}, headers=headers),
            lambda: import_playlist(client, headers, ref=ALBUM, overwrite=True),
            lambda: client.post(f"{API}/matchups/result", json=duel, headers=headers),
            lambda: delete_account(client, headers),
        )
        return actions[(i + i // 10) % 5]()

    codes = together(run, 20)
    assert not [code for code in codes if code >= 500]
