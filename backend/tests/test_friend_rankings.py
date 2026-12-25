from datetime import UTC, datetime, timedelta

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import update
from test_albums import ALBUM, PLAYLIST
from test_api import API, guest, import_playlist, play
from test_common_ranking import album, search
from test_profiles import befriend, hide, rate, show_to
from test_social import add, ask, my_id

from app.models import Comparison

TRACKS = range(1, 6)


@pytest.fixture
def friends(client, auth, deezer, session_factory, monkeypatch):
    """Lea, and her friend Max who played a few duels on the album: their sessions, and his ranking."""
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    maxime = sign_up(client, "max")
    befriend(client, auth, maxime)
    return auth, maxime, ranked(client, session_factory, maxime)


def ranked(client, session_factory, headers, ref=ALBUM, matches=1) -> int:
    playlist_id = import_playlist(client, headers, ref=ref).json()["playlist"]["playlist_id"]
    rate(session_factory, playlist_id, {1: 900, 2: 700}, matches=matches)
    return playlist_id


def faces(client, headers, kind="album", deezer_id=12345):
    res = client.get(f"{API}/friends/rankings", params={"kind": kind, "deezer_id": deezer_id}, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


def names(*args, **kwargs) -> list[str]:
    return [f["username"] for f in faces(*args, **kwargs)]


def test_a_friend_shows_from_their_first_duel(client, friends, session_factory):
    lea, maxime, playlist_id = friends
    [face] = faces(client, lea)
    assert (face["username"], face["playlist_id"], face["nb_comparisons"]) == ("max", playlist_id, 1)
    assert 0 < face["placement_progress"] < 1 and "email" not in face
    # Their notes open, and are theirs.
    tracks = client.get(f"{API}/playlists/{playlist_id}/tracks", headers=lea).json()
    assert [t["elo_rating"] for t in tracks if t["matches_played"]] == [900, 700]
    # Nobody sees themselves.
    assert names(client, maxime) == []
    rate(session_factory, playlist_id, {1: 800, 2: 800}, matches=0)
    assert names(client, lea) == []


def test_the_most_duels_come_first_and_the_number_alone_is_not_enough(client, friends, session_factory):
    lea, _, _ = friends
    for name, matches in (("zoe", 4), ("tom", 2)):
        someone = sign_up(client, name)
        befriend(client, lea, someone)
        ranked(client, session_factory, someone, matches=matches)
    assert names(client, lea) == ["zoe", "tom", "max"]
    # The playlist with the same number is something else.
    assert names(client, lea, kind="playlist") == []
    ranked(client, session_factory, someone, ref=PLAYLIST)
    assert names(client, lea, kind="playlist") == ["tom"]
    assert [(a["album_id"], a["nb_friends"]) for a in search(client, lea).json()] == [(12345, 3)]


@pytest.mark.parametrize("case", ["hidden", "private", "shared", "shared with me, then hidden", "ended"])
def test_who_does_not_show(client, friends, case):
    lea, maxime, playlist_id = friends
    if case == "hidden":
        hide(client, maxime, playlist_id)
    elif case == "private":
        show_to(client, maxime, "private")
    elif case == "ended":
        client.delete(f"{API}/friends/{my_id(client, maxime)}", headers=lea)
    else:
        someone = lea
        if case == "shared":
            someone = sign_up(client, "zoe")
            befriend(client, maxime, someone)
        add(client, maxime, playlist_id, my_id(client, someone))
        if case != "shared":
            hide(client, maxime, playlist_id)
    assert names(client, lea) == []
    assert [a["nb_friends"] for a in search(client, lea, "discovery").json()] == []


def test_only_friends_show(client, friends):
    _, maxime, _ = friends
    tom = sign_up(client, "tom")
    assert names(client, tom) == []
    assert ask(client, tom, "max").status_code == 200
    assert names(client, tom) == []
    visitor = guest(client)
    params = {"kind": "album", "deezer_id": 12345}
    assert client.get(f"{API}/friends/rankings", params=params, headers=visitor).status_code == 403
    assert search(client, visitor).json() == []


def test_an_album_only_a_friend_ranks_opens_for_friends(client, friends):
    """Too few duels, or a profile for friends only: it does not count for everyone."""
    lea, maxime, _ = friends
    show_to(client, maxime, "friends")
    assert names(client, lea) == ["max"]
    [found] = search(client, lea, "discovery").json()
    assert (found["nb_people"], found["nb_friends"]) == (0, 1)
    assert album(client, lea).json()["nb_people"] == 0
    assert client.get(f"{API}/tracks/1/preview", headers=lea).status_code == 200
    stranger = sign_up(client, "tom")
    assert client.get(f"{API}/tracks/1/preview", headers=stranger).status_code == 404
    assert album(client, stranger).status_code == 404
    assert search(client, stranger, "discovery").json() == []


def activity(client, headers) -> list[tuple[str, list[str], int]]:
    res = client.get(f"{API}/friends/activity", headers=headers)
    assert res.status_code == 200, res.text
    return [(a["title"], [f["username"] for f in a["friends"]], a["playlist_id"]) for a in res.json()]


def test_what_friends_ranked_lately(client, friends, session_factory):
    lea, maxime, playlist_id = friends
    # A duel or two is not a ranking yet.
    assert activity(client, lea) == []
    zoe = sign_up(client, "zoe")
    befriend(client, lea, zoe)
    others = [ranked(client, session_factory, zoe), ranked(client, session_factory, zoe, ref=PLAYLIST)]
    for headers, ranking in ((maxime, playlist_id), *((zoe, r) for r in others)):
        play(client, headers, ranking)
        rate(session_factory, ranking, dict.fromkeys(TRACKS, 800))

    # The latest first, and one line for the album that both rank: it opens the ranking of the latest.
    [(_, first, opened), (_, both, album_of)] = activity(client, lea)
    assert (first, opened) == (["zoe"], others[1])
    assert (both, album_of) == (["zoe", "max"], others[0])
    assert client.get(f"{API}/playlists/{opened}", headers=lea).status_code == 200
    # A duel skipped since is not one played: the order stays. An answer puts its music first.
    with session_factory() as db:
        for n, ranking in enumerate((playlist_id, *others)):
            earlier = datetime.now(UTC) - timedelta(days=3 - n)
            db.execute(update(Comparison).where(Comparison.playlist_id == ranking).values(created_at=earlier))
        db.commit()
    play(client, maxime, playlist_id, result="S")
    assert [opened for *_, opened in activity(client, lea)] == [others[1], others[0]]
    play(client, maxime, playlist_id)
    rate(session_factory, playlist_id, dict.fromkeys(TRACKS, 800))
    assert [(both, opened) for _, both, opened in activity(client, lea)] == [
        (["max", "zoe"], playlist_id),
        (["zoe"], others[1]),
    ]
    play(client, zoe, others[0])
    rate(session_factory, others[0], dict.fromkeys(TRACKS, 800))
    # Only those of friends, and not one's own.
    assert [names for _, names, _ in activity(client, maxime)] == []

    # Among my own music, how alike we are there: only the album, which I also rank.
    mine = import_playlist(client, lea, ref=ALBUM).json()["playlist"]["playlist_id"]
    play(client, lea, mine)
    ask_mine = lambda: client.get(f"{API}/friends/activity", params={"mine": True}, headers=lea).json()  # noqa: E731
    best = {t: 1000 - 100 * i for i, t in enumerate(TRACKS)}
    rate(session_factory, mine, best)
    rate(session_factory, others[0], best)
    [same] = ask_mine()
    assert same["playlist_id"] == others[0] and same["compatibility"] > 0.65
    rate(session_factory, others[0], {t: 1700 - rating for t, rating in best.items()})
    assert ask_mine()[0]["compatibility"] < 0.35

    # What a friend hides, or did long ago, does not show.
    hide(client, zoe, others[1])
    show_to(client, maxime, "private")
    assert [names for _, names, _ in activity(client, lea)] == [["zoe"]]
    with session_factory() as db:
        db.execute(update(Comparison).values(created_at=datetime.now(UTC) - timedelta(days=31)))
        db.commit()
    assert activity(client, lea) == []
    assert client.get(f"{API}/friends/activity", headers=guest(client)).status_code == 403


def test_how_alike_we_are_on_this_music(client, friends, session_factory):
    lea, _, playlist_id = friends
    assert faces(client, lea)[0]["compatibility"] is None
    mine = import_playlist(client, lea, ref=ALBUM).json()["playlist"]["playlist_id"]
    same = {track: 1000 - 100 * track for track in TRACKS}
    rate(session_factory, mine, same)
    rate(session_factory, playlist_id, same)
    alike = faces(client, lea)[0]["compatibility"]
    rate(session_factory, playlist_id, {track: -rating for track, rating in same.items()})
    assert faces(client, lea)[0]["compatibility"] < 0.5 < alike
