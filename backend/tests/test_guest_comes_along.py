"""A guest who signs in to an account they already had: what they did goes to it, once, and nothing is lost."""

from collections import Counter

import pytest
from conftest import sign_up
from sqlalchemy import func, select, update
from test_accounts import PASSWORD
from test_admin import TODAY, read, settings  # noqa: F401  (settings is a fixture)
from test_admin import admin as admin  # noqa: PLC0414  (a fixture)
from test_api import API, NEW_ACCOUNT, answer, figures, import_playlist, ranking, refitted, undo
from test_api import guest as visitor
from test_invites import ALBUM, call_me, comparison, open_as_guest, ranked, send, token  # noqa: F401  (fixtures)

from app.core.config import get_settings
from app.models import AppUser, Comparison, FinalComparison, InviteAnswer, Playlist, PlaylistVoice, UserSkin
from app.services.guest_service import GuestService

LINK, OTHER = "https://www.deezer.com/playlist/12345", "https://www.deezer.com/playlist/999"


@pytest.fixture
def phone(client) -> dict[str, str]:
    """A guest of the app."""
    return {"Authorization": f"Bearer {client.post(f'{API}/auth/guest').json()['access_token']}"}


def bring(client, guest, name="lea", password=PASSWORD):
    body = {"email": f"{name}@example.com", "password": password, "guest": guest["Authorization"].split()[1]}
    return client.post(f"{API}/auth/login", json=body)


def came_along(client, guest, name="lea") -> bool | None:
    res = bring(client, guest, name)
    assert res.status_code == 200, res.text
    return res.json()["guest_came_along"]


def music(client, auth) -> dict[int, dict]:
    return {p["deezer_id"]: p for p in client.get(f"{API}/playlists", headers=auth).json()}


def import_as(client, auth, link=LINK) -> int:
    return import_playlist(client, auth, ref=link).json()["playlist"]["playlist_id"]


def test_music_that_the_account_does_not_rank_moves_as_it_is(client, auth, deezer, phone, session_factory):
    mine = import_as(client, phone)
    for pair in ((101, 102), (102, 103), (103, 104)):
        answer(client, phone, mine, *pair)
    before = ranking(client, phone, mine)
    never_played = import_as(client, phone, ALBUM)
    assert came_along(client, phone) is True
    assert {p["playlist_id"]: p["nb_comparisons"] for p in music(client, auth).values()} == {mine: 3, never_played: 0}
    assert ranking(client, auth, mine) == before
    # Their duels are those of the account: the last one can be undone, and one more goes with them.
    last = answer(client, auth, mine, 101, 104)
    assert undo(client, auth, last) == 200
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(PlaylistVoice)) == 1


def test_the_duels_of_music_both_rank_join(client, auth, deezer, playlist_id, phone, session_factory):
    answer(client, auth, playlist_id, 101, 102)
    answer(client, auth, playlist_id, 101, 103, "A+")
    theirs = import_as(client, phone)
    answer(client, phone, theirs, 104, 101)
    answer(client, phone, theirs, 104, 102, "S")
    answer(client, phone, theirs, 104, 103, "D")
    history = f"{API}/playlists/{playlist_id}/history"
    assert came_along(client, phone) is True

    [only] = music(client, auth).values()
    assert (only["playlist_id"], only["nb_comparisons"]) == (playlist_id, 4), "without the skipped one"
    assert {t: r["matches_played"] for t, r in ranking(client, auth, playlist_id).items()} == {
        101: 3,
        102: 1,
        103: 2,
        104: 2,
    }
    # The same as if all of them had been played here.
    known = {t: r["elo_rating"] for t, r in ranking(client, auth, playlist_id).items()}
    assert known == pytest.approx(refitted(session_factory), abs=1)
    assert client.get(history, headers=auth).json()["duels"][-1] == 4
    with session_factory() as db:
        duels = db.scalars(select(Comparison).order_by(Comparison.comparison_id)).all()
        assert [d.result for d in duels] == ["A", "A+", "A", "S", "D"]
        assert len({(d.user_id, d.voice_id) for d in duels}) == 1
    same = sign_up(client, "max")
    copy = import_as(client, same)
    for a, b, result in ((101, 102, "A"), (101, 103, "A+"), (104, 101, "A"), (104, 103, "D")):
        answer(client, same, copy, a, b, result)
    assert figures(ranking(client, same, copy)) == figures(ranking(client, auth, playlist_id))


def test_a_track_the_account_never_had_is_left_out(client, auth, deezer, playlist_id, phone):
    from conftest import deezer_track

    deezer.tracks = [*deezer.tracks, deezer_track(105)]
    theirs = import_as(client, phone)
    answer(client, phone, theirs, 105, 101)
    answer(client, phone, theirs, 102, 101)
    assert came_along(client, phone) is True
    assert music(client, auth)[12345]["nb_comparisons"] == 1
    assert ranking(client, auth, playlist_id).keys() == {101, 102, 103, 104}


def test_only_the_music_they_chose_or_ranked_follows_a_guest_of_the_site(client, auth, deezer):
    guest = visitor(client)
    assert music(client, guest).keys() == {777}, "given to every guest"
    assert came_along(client, guest) is True
    assert music(client, auth) == {}
    guest = visitor(client)
    given = music(client, guest)[777]["playlist_id"]
    client.get(f"{API}/playlists/{given}/tracks", headers=guest)
    answer(client, guest, given, 101, 102)
    assert came_along(client, guest) is True
    assert music(client, auth)[777]["nb_comparisons"] == 1


def test_a_ranking_never_opened_gets_the_duels_too(client, deezer):
    """An account made from a guest of the site still has the music given to it, whose tracks were never asked for."""
    first = visitor(client)
    converted = client.post(f"{API}/auth/convert", json=NEW_ACCOUNT, headers=first).json()["access_token"]
    guest = visitor(client)
    given = music(client, guest)[777]["playlist_id"]
    client.get(f"{API}/playlists/{given}/tracks", headers=guest)
    answer(client, guest, given, 101, 102)
    login = {"email": NEW_ACCOUNT["email"], "password": NEW_ACCOUNT["password"]}
    res = client.post(f"{API}/auth/login", json=login | {"guest": guest["Authorization"].split()[1]})
    assert res.json()["guest_came_along"] is True
    [only] = music(client, {"Authorization": f"Bearer {converted}"}).values()
    assert (only["nb_comparisons"], only["nb_tracks"]) == (1, 4)


def test_a_guest_comes_once_and_only_with_their_own_session(client, auth, deezer, phone):
    import_as(client, phone)
    assert came_along(client, auth) is None, "an account is not a guest"
    assert came_along(client, {"Authorization": "Bearer nonsense"}) is None
    assert bring(client, phone, password="wrong").status_code == 401
    assert len(music(client, phone)) == 1, "nothing moves without the password"
    assert came_along(client, phone) is True
    assert client.get(f"{API}/users/me", headers=phone).status_code == 401
    max_ = sign_up(client, "max")
    assert came_along(client, phone, "max") is None
    assert (len(music(client, auth)), len(music(client, max_))) == (1, 0)


def test_a_failure_does_not_prevent_signing_in(client, auth, deezer, phone, monkeypatch):
    mine = import_as(client, phone)

    def fail(*_, **__):
        raise RuntimeError

    monkeypatch.setattr(GuestService, "_give_answers", fail)
    res = bring(client, phone).json()
    assert res["guest_came_along"] is False
    opened = {"Authorization": f"Bearer {res['access_token']}"}
    assert client.get(f"{API}/users/me", headers=opened).json()["username"] == "lea"
    assert music(client, auth) == {}
    assert music(client, phone)[12345]["playlist_id"] == mine, "all or nothing"


def test_the_answer_to_a_link_follows(client, auth, ranked, token):  # noqa: F811
    max_ = sign_up(client, "max")
    guest, album = open_as_guest(client, token)
    for a in range(101, 105):
        answer(client, guest, album, a, a + 4)
    call_me(client, guest, token, "Zoe")
    score = comparison(client, guest, token)["compatibility"]["score"]
    assert came_along(client, guest, "max") is True
    result = comparison(client, max_, token)
    assert result["has_joined"] and result["compatibility"]["score"] == score and not result["is_brief"]
    everyone = client.get(f"{API}/invites/{token}/group", headers=auth).json()["people"]
    assert [p["username"] for p in everyone] == ["max"], "no longer the name of the guest"


def test_the_sender_does_not_answer_their_own_link(client, auth, ranked, token, session_factory):  # noqa: F811
    guest, album = open_as_guest(client, token)
    answer(client, guest, album, 101, 102)
    assert came_along(client, guest) is True
    with session_factory() as db:
        assert db.scalars(select(InviteAnswer)).all() == []
        assert db.scalar(select(func.count()).select_from(Playlist)) == 1


def test_nobody_answers_twice_nor_someone_blocked(client, auth, ranked, token, session_factory):  # noqa: F811
    max_, tom = sign_up(client, "max"), sign_up(client, "tom")
    client.post(f"{API}/invites/{token}/start", headers=max_)
    code = client.get(f"{API}/users/me", headers=auth).json()["code"]
    assert client.post(f"{API}/blocks", json={"code": code}, headers=tom).status_code == 204
    for name in ("max", "tom"):
        guest, _ = open_as_guest(client, token)
        assert came_along(client, guest, name) is True
    with session_factory() as db:
        assert [a.user.username for a in db.scalars(select(InviteAnswer))] == ["max"]


def test_skins_and_the_final_follow_without_replacing(client, auth, phone, session_factory):
    with session_factory() as db:
        ids = dict(db.execute(select(AppUser.is_guest, AppUser.user_id)).all())
        db.add_all([UserSkin(user_id=ids[True], skin=s) for s in ("neon", "coin")])
        db.add(UserSkin(user_id=ids[False], skin="coin", is_seen=True))
        db.execute(update(AppUser).where(AppUser.is_guest).values(record_skin="neon", deezer_profile_id=5))
        db.commit()
    assert came_along(client, phone) is True
    me = client.get(f"{API}/users/me", headers=auth).json()
    assert (me["record_skin"], me["deezer_profile_id"]) == ("neon", 5)
    with session_factory() as db:
        assert dict(db.execute(select(UserSkin.skin, UserSkin.is_seen)).all()) == {"neon": False, "coin": True}


@pytest.mark.parametrize("has_final", [False, True])
def test_the_final_of_the_account_stays(client, auth, deezer, playlist_id, phone, session_factory, has_final):
    with session_factory() as db:
        ids = dict(db.execute(select(AppUser.is_guest, AppUser.user_id)).all())
        db.add(FinalComparison(user_id=ids[True], track_a_id=101, track_b_id=102, result="A"))
        if has_final:
            db.add(FinalComparison(user_id=ids[False], track_a_id=103, track_b_id=104, result="A"))
        db.commit()
    assert came_along(client, phone) is True
    with session_factory() as db:
        [kept] = db.scalars(select(FinalComparison))
        assert (kept.user_id, kept.track_a_id) == (ids[False], 103 if has_final else 101)


def test_nothing_is_counted_twice(client, admin, auth, deezer, playlist_id, phone):  # noqa: F811
    answer(client, auth, playlist_id, 101, 102)
    theirs, other = import_as(client, phone), import_as(client, phone, OTHER)
    for album in (theirs, other):
        answer(client, phone, album, 101, 102)
    before = read(client, admin, "overview"), read(client, admin, "growth"), read(client, admin, "system")["nb_duels"]
    assert came_along(client, phone) is True
    after = read(client, admin, "overview"), read(client, admin, "growth"), read(client, admin, "system")["nb_duels"]
    assert before == after
    assert after[1]["guests"] == after[1]["guests_playing"] == 1 and after[1]["guests_joining"] == 0


def test_the_music_that_came_counts_for_everyone(client, auth, deezer, phone, session_factory):
    mine = import_as(client, phone, ALBUM)
    for _ in range(3):
        for a, b in ((101, 102), (103, 104), (101, 103), (102, 104)):
            answer(client, phone, mine, a, b)
    with session_factory() as db:
        assert Counter(db.scalars(select(Playlist.is_counted))) == {False: 1}
    assert came_along(client, phone) is True
    with session_factory() as db:
        assert Counter(db.scalars(select(Playlist.is_counted))) == {True: 1}


def test_the_test_accounts_take_a_guest_too(client, auth, phone, monkeypatch, session_factory):
    from app.services import dev_account_service

    monkeypatch.setattr(get_settings(), "test_mode", True)
    lea = lambda _self, db, **_: db.scalar(select(AppUser).where(AppUser.username == "lea"))  # noqa: E731
    monkeypatch.setattr(dev_account_service.DevAccountService, "sign_in", lea)
    body = {"username": "Alice", "guest": phone["Authorization"].split()[1]}
    assert client.post(f"{API}/auth/test-login", json=body).json()["guest_came_along"] is True
