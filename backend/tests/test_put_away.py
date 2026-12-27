"""What someone no longer wants to be suggested: docs/social-rules.md#suggestions-put-away."""

import pytest
from conftest import deezer_track, sign_up
from sqlalchemy import func, select
from test_albums import ALBUM, PLAYLIST
from test_api import API, guest, import_playlist, play
from test_friend_rankings import activity
from test_guest_comes_along import came_along
from test_profiles import people, rate, same_taste, similar, suggested  # noqa: F401  (fixtures)
from test_social import my_id
from test_suggestions import add_album, suggestions  # noqa: F401  (a fixture)

from app.models import PutAway
from app.services import put_away_service, suggestion_service


def away(client, who) -> list[tuple[str, int, int]]:
    res = client.get(f"{API}/put-away", headers=who)
    assert res.status_code == 200, res.text
    return shown(res)


def shown(res) -> list[tuple[str, int, int]]:
    return [(a["kind"], a["target_id"], a["friend_id"]) for a in res.json()]


def put_away(client, who, kind, target_id, **friend) -> list[tuple[str, int, int]]:
    res = client.post(f"{API}/put-away", json={"kind": kind, "target_id": target_id, **friend}, headers=who)
    assert res.status_code == 200, res.text
    return shown(res)


def bring_back(client, who, kind, target_id, friend_id=0) -> list[tuple[str, int, int]]:
    res = client.delete(f"{API}/put-away/{kind}/{target_id}", params={"friend_id": friend_id}, headers=who)
    assert res.status_code == 200, res.text
    return shown(res)


def test_each_answer_gives_the_whole_list_the_latest_first(client, auth, deezer):
    for who in (auth, guest(client)):
        assert away(client, who) == []
        put_away(client, who, "album", 5)
        put_away(client, who, "playlist", 5)
        everything = [("album", 5, 9), ("playlist", 5, 0), ("album", 5, 0)]
        assert put_away(client, who, "album", 5, friend_id=9) == everything == away(client, who)
        # Again: it is the latest.
        assert put_away(client, who, "album", 5)[0] == ("album", 5, 0)
        assert bring_back(client, who, "album", 5) == [("album", 5, 9), ("playlist", 5, 0)]
        assert bring_back(client, who, "album", 5) == [("album", 5, 9), ("playlist", 5, 0)], "harmless"
        assert bring_back(client, who, "album", 5, friend_id=9) == [("playlist", 5, 0)]


@pytest.mark.parametrize(
    "wrong",
    [
        {"kind": "song", "target_id": 1},
        {"kind": "album", "target_id": 0},
        {"kind": "album", "target_id": 2**63},
        {"kind": "album", "target_id": 1, "friend_id": 2**31},
        {"kind": "person", "target_id": 1, "friend_id": 2},
    ],
)
def test_what_makes_no_sense_is_refused(client, auth, wrong):
    assert client.post(f"{API}/put-away", json=wrong, headers=auth).status_code == 422


def test_the_oldest_ones_come_back_when_there_are_too_many(client, auth, monkeypatch):
    monkeypatch.setattr(put_away_service, "MOST_KEPT", 3)
    for album in range(1, 6):
        put_away(client, auth, "album", album)
    assert [target for _, target, _ in away(client, auth)] == [5, 4, 3]


def test_an_album_put_away_is_not_suggested_nor_another_edition(client, people, add_album, session_factory):  # noqa: F811
    lea, max_ = people["lea"], people["max"]
    add_album(lea, 1)
    for album in (2, 3):
        add_album(max_, album)
    assert {a["album_id"] for a in suggestions(client, lea)["albums"]} == {2, 3}
    # Not to be asked of a friend is something else.
    put_away(client, lea, "album", 2, friend_id=my_id(client, max_))
    put_away(client, lea, "playlist", 3)
    assert {a["album_id"] for a in suggestions(client, lea)["albums"]} == {2, 3}
    put_away(client, lea, "album", 2)
    assert {a["album_id"] for a in suggestions(client, lea)["albums"]} == {3}
    with session_factory() as db:
        album = db.get(suggestion_service.Album, 3)
        album.title = "Album 2 (Deluxe)"
        db.commit()
    assert suggestions(client, lea)["albums"] == []
    bring_back(client, lea, "album", 2)
    assert {a["album_id"] for a in suggestions(client, lea)["albums"]} == {2, 3}


def test_nor_by_its_artist(client, auth, deezer, add_album):  # noqa: F811
    suggestion_service._albums_of.clear()
    add_album(auth, 1, "SZA")
    one = {"nb_tracks": 10, "record_type": "album", "artist": {"name": "SZA"}}
    titles = {5: "Ctrl", 6: "Ctrl (Deluxe)", 7: "SOS"}
    deezer.found = [{**one, "id": i, "title": title} for i, title in titles.items()]
    put_away(client, auth, "album", 6)
    body = client.get(f"{API}/suggestions/artist", headers=auth).json()
    assert [a["title"] for a in body["albums"]] == ["SOS"]
    put_away(client, auth, "album", 7)
    assert client.get(f"{API}/suggestions/artist", headers=auth).json() is None


def test_people_put_away_are_not_suggested(client, people, same_taste):  # noqa: F811
    lea = people["lea"]
    assert set(suggested(client, lea)) == {"zoe"} and set(similar(client, lea)) == {"tom"}
    for name in ("zoe", "tom"):
        put_away(client, lea, "person", my_id(client, people[name]))
    assert suggested(client, lea) == similar(client, lea) == {}
    # They are not told, and nothing changes for them.
    assert "lea" in similar(client, people["tom"]) and "lea" in suggested(client, people["zoe"])


def test_nor_what_friends_rank(client, people, deezer, session_factory):  # noqa: F811
    lea, max_ = people["lea"], people["max"]
    deezer.tracks = [deezer_track(i) for i in range(1, 6)]
    for ref in (ALBUM, PLAYLIST):  # the same number, on purpose
        ranking = import_playlist(client, max_, ref=ref).json()["playlist"]["playlist_id"]
        play(client, max_, ranking)
        rate(session_factory, ranking, dict.fromkeys(range(1, 6), 800))
    kinds = lambda: [a["kind"] for a in client.get(f"{API}/friends/activity", headers=lea).json()]  # noqa: E731
    assert sorted(kinds()) == ["album", "playlist"] and len(activity(client, lea)) == 2
    put_away(client, lea, "album", 12345, friend_id=my_id(client, max_))
    assert len(kinds()) == 2
    put_away(client, lea, "album", 12345)
    assert kinds() == ["playlist"]
    put_away(client, lea, "playlist", 12345)
    assert kinds() == []
    import_playlist(client, lea, ref=ALBUM)
    assert kinds() == ["album"], "someone who ranks it by now wants the news of it"


def test_it_follows_a_guest_to_their_account(client, auth, deezer, session_factory):
    visitor = {"Authorization": f"Bearer {client.post(f'{API}/auth/guest').json()['access_token']}"}
    put_away(client, auth, "album", 1)
    put_away(client, visitor, "album", 1)
    put_away(client, visitor, "album", 2)
    assert came_along(client, visitor) is True
    assert sorted(away(client, auth)) == [("album", 1, 0), ("album", 2, 0)]
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(PutAway)) == 2
    assert away(client, sign_up(client, "max")) == []
