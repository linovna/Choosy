import threading
from datetime import UTC, datetime, timedelta

import pytest
from conftest import POSTGRES_URL, deezer_track, sign_up
from sqlalchemy import event, func, select, true, update
from sqlalchemy.exc import OperationalError
from test_albums import ALBUM, demo_albums  # noqa: F401  (a fixture)
from test_api import API, guest, import_playlist, play

from app.core.config import get_settings
from app.models import Album, AppUser, Comparison, Playlist, PlaylistTrack, Track
from app.services import cleanup_service
from app.services.catalog_service import ImportIssues, get_album
from app.services.cleanup_service import CleanupService

DAY = timedelta(days=1)
needs_postgres = pytest.mark.skipif(not POSTGRES_URL, reason="needs PostgreSQL")


@pytest.fixture(autouse=True)
def every_time(monkeypatch):
    monkeypatch.setattr(cleanup_service, "CATALOG_INTERVAL_SECONDS", 0)


def clean(session_factory) -> None:
    with session_factory() as db:
        CleanupService().run(db, guest_ttl=DAY, invited_ttl=30 * DAY, phone_ttl=60 * DAY)


def ids(session_factory, column) -> set[int]:
    with session_factory() as db:
        return set(db.scalars(select(column)))


def age_albums(session_factory) -> None:
    with session_factory() as db:
        db.execute(update(Album).values(synced_at=datetime.now(UTC) - timedelta(days=30)))
        db.commit()


def delete_playlist(client, auth, playlist_id) -> None:
    assert client.delete(f"{API}/playlists/{playlist_id}", headers=auth).status_code == 200


def test_tracks_go_with_their_last_playlist(client, auth, playlist_id, deezer, session_factory):
    play(client, auth, playlist_id)
    deezer.tracks = [deezer_track(i) for i in (103, 104, 105)]
    other = sign_up(client, "max")
    import_playlist(client, other)
    clean(session_factory)
    assert ids(session_factory, Track.track_id) == {101, 102, 103, 104, 105}
    delete_playlist(client, auth, playlist_id)
    clean(session_factory)
    assert ids(session_factory, Track.track_id) == {103, 104, 105}


def test_a_hidden_track_keeps_its_place_and_its_duels(client, auth, playlist_id, deezer, session_factory):
    play(client, auth, playlist_id)
    deezer.tracks = [deezer_track(105)]
    assert client.post(f"{API}/playlists/{playlist_id}/sync", headers=auth).status_code == 200
    clean(session_factory)
    assert ids(session_factory, Track.track_id) == {101, 102, 103, 104, 105}
    assert len(ids(session_factory, Comparison.comparison_id)) == 1


def test_an_album_stays_a_week_after_deezer_gave_it(client, auth, deezer, session_factory):
    delete_playlist(client, auth, import_playlist(client, auth, ref=ALBUM).json()["playlist"]["playlist_id"])
    clean(session_factory)
    assert len(ids(session_factory, Track.track_id)) == 4
    age_albums(session_factory)
    clean(session_factory)
    assert ids(session_factory, Album.album_id) == ids(session_factory, Track.track_id) == set()


def test_the_albums_of_the_demo_are_never_asked_for_again(client, deezer, demo_albums, session_factory):  # noqa: F811
    deezer.get_album = lambda i, answer=deezer.get_album: answer(i) | {"tracks": {"data": [deezer_track(i)]}}
    deezer.tracks = [deezer_track(1)]
    guest(client)
    age_albums(session_factory)
    with session_factory() as db:
        db.execute(update(AppUser).values(created_at=datetime.now(UTC) - 2 * DAY))
        db.commit()
    clean(session_factory)
    assert ids(session_factory, AppUser.user_id) == ids(session_factory, Playlist.playlist_id) == set()
    assert ids(session_factory, Album.album_id) == {12345, 678}
    assert ids(session_factory, Track.track_id) == {12345, 678}


def test_a_guest_arrives_in_few_statements(client, deezer, demo_albums, session_factory, monkeypatch):  # noqa: F811
    monkeypatch.setattr(get_settings(), "demo_playlist_ids", [])
    monkeypatch.setattr(cleanup_service, "CATALOG_INTERVAL_SECONDS", 3600)
    deezer.get_album = lambda i, answer=deezer.get_album: answer(i) | {"tracks": {"data": [deezer_track(i)]}}
    deezer.tracks = [deezer_track(1)]
    guest(client)
    statements = []
    event.listen(session_factory.kw["bind"], "before_cursor_execute", lambda *args: statements.append(args[2]))
    guest(client)
    # The two limits on new accounts, the expired guests, the cleanup of the catalog, the albums, their tracks, the
    # account and its playlists, one by one on SQLite.
    assert len(statements) <= 9


def test_the_catalog_is_looked_at_once_in_a_while(client, auth, playlist_id, session_factory, monkeypatch):
    clean(session_factory)
    delete_playlist(client, auth, playlist_id)
    monkeypatch.setattr(cleanup_service, "CATALOG_INTERVAL_SECONDS", 3600)
    clean(session_factory)
    assert len(ids(session_factory, Track.track_id)) == 4
    monkeypatch.setattr(cleanup_service, "CATALOG_INTERVAL_SECONDS", 0)
    clean(session_factory)
    assert ids(session_factory, Track.track_id) == set()


def test_a_run_is_limited(client, auth, playlist_id, session_factory, monkeypatch):
    delete_playlist(client, auth, playlist_id)
    monkeypatch.setattr(cleanup_service, "TRACKS_AT_ONCE", 3)
    clean(session_factory)
    assert len(ids(session_factory, Track.track_id)) == 1


def test_what_was_linked_since_the_choice_is_kept(client, auth, playlist_id, session_factory, monkeypatch):
    """The first look finds every track unused, as if it dated from before the import: the second one decides."""
    looks = iter([true(), cleanup_service._unused_track()])
    monkeypatch.setattr(cleanup_service, "_unused_track", lambda: next(looks))
    clean(session_factory)
    assert next(looks, None) is None
    assert ids(session_factory, PlaylistTrack.track_id) == {101, 102, 103, 104}


def test_a_failure_does_not_stop_the_visitor(client, deezer, monkeypatch):
    def fail(_db):
        raise OperationalError("DELETE", {}, Exception("lock timeout"))

    monkeypatch.setattr(CleanupService, "_delete_tracks", staticmethod(fail))
    assert client.post(f"{API}/auth/demo").status_code == 201


@needs_postgres
def test_rows_held_by_an_import_are_left_alone(client, auth, playlist_id, deezer, session_factory):
    album_playlist = import_playlist(client, auth, ref=ALBUM.replace("12345", "678")).json()["playlist"]["playlist_id"]
    deezer.tracks = [deezer_track(i) for i in (201, 202)]
    loose = import_playlist(client, auth, ref="https://www.deezer.com/playlist/9").json()["playlist"]["playlist_id"]
    age_albums(session_factory)
    delete_playlist(client, auth, album_playlist)
    delete_playlist(client, auth, loose)
    with session_factory() as db:
        assert get_album(db, 678, deezer=None, issues=ImportIssues()).album_id == 678
        # What a link or a duel does to the track it names.
        db.scalar(select(Track.track_id).where(Track.track_id == 201).with_for_update(read=True, key_share=True))
        clean(session_factory)
        assert ids(session_factory, Album.album_id) == {678}
        assert 201 in ids(session_factory, Track.track_id)
        assert 202 not in ids(session_factory, Track.track_id)


@needs_postgres
def test_a_guest_who_is_becoming_an_account_keeps_everything(client, deezer, session_factory):
    guest(client)
    with session_factory() as db:
        db.execute(update(AppUser).values(created_at=datetime.now(UTC) - 2 * DAY))
        db.commit()
        db.scalar(select(AppUser.user_id).with_for_update())
        clean(session_factory)
        assert len(ids(session_factory, Playlist.playlist_id)) == 1
    clean(session_factory)
    assert ids(session_factory, AppUser.user_id) == ids(session_factory, Playlist.playlist_id) == set()


@needs_postgres
def test_starting_over_and_updating_an_album_at_once(client, auth, deezer, session_factory):
    """Both lock the playlist, then the album: in another order, they would block each other."""
    playlist_id = import_playlist(client, auth, ref=ALBUM).json()["playlist"]["playlist_id"]
    with session_factory() as db:
        db.scalar(select(Playlist.playlist_id).where(Playlist.playlist_id == playlist_id).with_for_update())
        statuses = []
        again = threading.Thread(
            target=lambda: statuses.append(import_playlist(client, auth, ref=ALBUM, overwrite=True).status_code)
        )
        again.start()
        again.join(1)
        assert again.is_alive(), "it waits for the playlist"
        # As the update does next. It would wait for ever, or fail, if the import already held the album.
        db.scalar(select(Album.album_id).with_for_update(nowait=True))
        db.rollback()
        again.join()
    assert statuses == [200]


@needs_postgres
def test_cleaning_without_a_pause_never_disturbs_anyone(client, deezer, session_factory, monkeypatch):
    """Playlists and albums come and go, with duels, while the same rows are being cleaned."""
    # Not zero: between its import and its first ranking, an album is protected by its age only.
    monkeypatch.setattr(cleanup_service, "ALBUM_KEPT", timedelta(seconds=1))
    people = [sign_up(client, f"user{i}") for i in range(4)]
    stop, emptied, problems, removed = threading.Event(), threading.Event(), [], []
    everyone = threading.Barrier(4, timeout=60)
    engine = session_factory.kw["bind"]

    def count(_conn, cursor, statement, *_):
        if statement.startswith("DELETE FROM track"):
            removed.append(cursor.rowcount)
            emptied.set()

    event.listen(engine, "after_cursor_execute", count)

    def keep_cleaning():
        while not stop.is_set():
            clean(session_factory)

    def live(i):
        try:
            for turn in range(6):
                ref = ALBUM if (i + turn) % 2 else "https://www.deezer.com/playlist/12345"
                res = import_playlist(client, people[i], ref=ref)
                assert res.status_code == 200, res.text
                playlist_id = res.json()["playlist"]["playlist_id"]
                play(client, people[i], playlist_id)
                tracks = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=people[i]).json()
                assert len(tracks) == 4
                with session_factory() as db:
                    duels = select(func.count()).where(Comparison.playlist_id == playlist_id)
                    assert db.scalar(duels) == 1
                    assert db.scalar(select(func.count()).where(PlaylistTrack.playlist_id == playlist_id)) == 4
                delete_playlist(client, people[i], playlist_id)
                if turn == 2:  # nobody uses anything: the rest starts again from an empty catalog
                    everyone.wait()
                    assert emptied.wait(60)
        except BaseException as exc:  # an assertion in a thread would be lost
            problems.append(exc)

    cleaner = threading.Thread(target=keep_cleaning)
    visitors = [threading.Thread(target=live, args=(i,)) for i in range(4)]
    for thread in (cleaner, *visitors):
        thread.start()
    for thread in visitors:
        thread.join()
    stop.set()
    cleaner.join()
    assert problems == []
    assert sum(removed) > 0, "the cleanup did meet them"


def test_a_guest_who_answered_a_link_stays_a_month(client, auth, deezer, session_factory):
    """The sender would otherwise lose them the next day."""
    deezer.tracks = [deezer_track(i) for i in (101, 102)]
    album = import_playlist(client, auth, ref=ALBUM).json()["playlist"]["playlist_id"]
    play(client, auth, album)
    token = client.post(f"{API}/playlists/{album}/invites", json={"befriends": True}, headers=auth).json()["token"]
    assert client.post(f"{API}/invites/{token}/guest").status_code == 201
    for days, left in ((2, 2), (31, 1)):
        with session_factory() as db:
            db.execute(update(AppUser).values(created_at=datetime.now(UTC) - days * DAY))
            db.commit()
        clean(session_factory)
        assert len(ids(session_factory, AppUser.user_id)) == left
