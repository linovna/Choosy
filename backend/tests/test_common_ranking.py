import pytest
from conftest import deezer_track, preview_url, sign_up
from sqlalchemy import update
from test_albums import ALBUM, PLAYLIST
from test_api import API, expire_previews, guest, import_playlist
from test_profiles import befriend, hide, rate, show_to
from test_social import add, my_id

from app.core.config import get_settings
from app.models import AppUser
from app.services.common_ranking import common_scores, preferred_share

ENOUGH = get_settings().min_people_for_common_scores
TRACKS = range(1, 6)
BEST_FIRST = {i: 1000 - i for i in TRACKS}


@pytest.fixture
def fans(client, deezer, session_factory, monkeypatch) -> list[tuple[dict[str, str], int]]:
    """Just enough people for common ratings, all with the same taste: their session and their ranking."""
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    people = []
    for i in range(ENOUGH):
        headers = sign_up(client, f"fan{i}")
        playlist_id = import_playlist(client, headers, ref=ALBUM).json()["playlist"]["playlist_id"]
        rate(session_factory, playlist_id, BEST_FIRST)
        people.append((headers, playlist_id))
    return people


def album(client, headers, album_id=12345):
    return client.get(f"{API}/albums/{album_id}", headers=headers)


def search(client, headers, q="", where=""):
    return client.get(f"{API}/albums{where}", params={"q": q}, headers=headers)


def scores(client, headers) -> dict[int, float | None]:
    return {t["track"]["track_id"]: t["score"] for t in album(client, headers).json()["tracks"]}


def test_preferred_share():
    assert preferred_share({1: 900, 2: 800, 3: 700}) == {1: 1, 2: 0.5, 3: 0}
    assert preferred_share({1: 900, 2: 800, 3: 800}) == {1: 1, 2: 0.25, 3: 0.25}
    assert preferred_share({1: 900}) == preferred_share({}) == {}


def test_common_scores_are_one_voice_per_person_whatever_the_scale():
    assert common_scores([{1: 2000, 2: 100}, {1: 801, 2: 802}], at_least=2) == {1: 0.5, 2: 0.5}
    # A track that too few people ranked has no score, but still says something about the others.
    assert common_scores([{1: 3, 2: 2, 3: 1}, {1: 2, 2: 1}], at_least=2) == {1: 1, 2: 0.25}


def test_the_common_ranking_of_an_album(client, fans, session_factory):
    rate(session_factory, fans[0][1], {i: i for i in TRACKS})
    body = album(client, fans[0][0]).json()
    assert (body["title"], body["artist"], body["nb_people"]) == (
        "Discovery",
        "Daft Punk",
        ENOUGH,
    )
    assert [t["track"]["track_id"] for t in body["tracks"]] == list(TRACKS)
    assert [t["score"] for t in body["tracks"]] == pytest.approx([0.8, 0.65, 0.5, 0.35, 0.2])


def test_too_few_people_have_no_common_rating(client, fans):
    hide(client, *fans[0])
    body = album(client, fans[0][0]).json()
    assert body["nb_people"] == ENOUGH - 1 and body["people_needed"] == ENOUGH
    assert [(t["track"]["track_id"], t["score"]) for t in body["tracks"]] == [(i, None) for i in TRACKS]


def test_the_number_of_people_is_a_setting(client, fans, monkeypatch):
    def needed(value: str) -> int:
        monkeypatch.setenv("MIN_PEOPLE_FOR_COMMON_SCORES", value)
        get_settings.cache_clear()
        return album(client, fans[0][0]).json()["people_needed"]

    try:
        assert needed(str(ENOUGH + 1)) == ENOUGH + 1
        assert set(scores(client, fans[0][0]).values()) == {None}
        assert needed("") == 5
        # The server reads its settings as it starts: it refuses to.
        monkeypatch.setenv("MIN_PEOPLE_FOR_COMMON_SCORES", "0")
        get_settings.cache_clear()
        with pytest.raises(ValueError):
            get_settings()
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


@pytest.mark.parametrize("case", ["hidden", "friends", "private", "shared", "inactive", "barely started"])
def test_who_does_not_count(client, fans, session_factory, case):
    headers, playlist_id = fans[0]
    if case == "hidden":
        hide(client, headers, playlist_id)
    elif case == "shared":
        befriend(client, headers, fans[1][0])
        assert add(client, headers, playlist_id, my_id(client, fans[1][0])).status_code == 200
    elif case == "inactive":
        with session_factory() as db:
            db.execute(update(AppUser).where(AppUser.username == "fan0").values(is_active=False))
            db.commit()
    elif case == "barely started":
        rate(session_factory, playlist_id, BEST_FIRST, matches=1)
    else:
        show_to(client, headers, case)
    assert album(client, fans[1][0]).json()["nb_people"] == ENOUGH - 1


def test_a_guest_sees_the_ratings_and_counts_once_they_have_an_account(client, fans, session_factory):
    visitor = guest(client)
    playlist_id = import_playlist(client, visitor, ref=ALBUM).json()["playlist"]["playlist_id"]
    rate(session_factory, playlist_id, BEST_FIRST)
    assert scores(client, visitor)[1] == 1
    assert album(client, visitor).json()["nb_people"] == ENOUGH
    res = client.post(
        f"{API}/auth/convert", json={"email": "n@example.com", "password": "password123"}, headers=visitor
    )
    assert res.status_code == 200, res.text
    assert album(client, fans[0][0]).json()["nb_people"] == ENOUGH + 1


def test_anyone_can_listen_to_an_album_with_common_ratings(client, fans, session_factory):
    visitor = guest(client)
    expire_previews(session_factory)
    assert client.get(f"{API}/tracks/1/preview", headers=visitor).status_code == 200
    for headers, playlist_id in fans:
        hide(client, headers, playlist_id)
    assert client.get(f"{API}/tracks/1/preview", headers=visitor).status_code == 404


def test_a_hidden_ranking_does_not_show_that_the_album_is_here(client, fans):
    for headers, playlist_id in fans:
        hide(client, headers, playlist_id)
    stranger = sign_up(client, "tom")
    assert album(client, stranger).status_code == album(client, stranger, 999).status_code == 404
    assert search(client, stranger, "discovery").json() == []
    # One can still come from one's own ranking.
    assert album(client, fans[0][0]).json()["nb_people"] == 0


@pytest.mark.parametrize(
    ("q", "found"), [("", 1), ("DÍSCO", 1), ("punk discovery", 1), ("daft homework", 0), ("%", 0), ("_", 0)]
)
def test_search_here(client, fans, deezer, q, found):
    deezer.calls.clear()
    assert [a["nb_people"] for a in search(client, fans[0][0], q).json()] == [ENOUGH] * found
    assert deezer.calls == []


def test_search_on_deezer(client, fans, deezer):
    one = {"title": "Homework", "artist": {"name": "Daft Punk"}, "cover_medium": preview_url(1), "nb_tracks": 16}
    deezer.found = [{**one, "id": 7}, {**one, "id": 12345}, {**one, "id": 8, "nb_tracks": 1}]
    res = search(client, fans[0][0], " daft punk ", "/deezer").json()
    assert [(a["album_id"], a["nb_people"]) for a in res] == [(7, 0), (12345, ENOUGH)]
    assert deezer.calls[-1] == "search daft punk"
    assert search(client, fans[0][0], "  ", "/deezer").status_code == 422
    deezer.down = True
    assert search(client, fans[0][0], "daft", "/deezer").status_code == 502


def test_searches_on_deezer_are_limited(client, auth, deezer):
    codes = [search(client, auth, "daft", "/deezer").status_code for _ in range(21)]
    assert codes == [200] * 20 + [429]


def test_a_playlist_is_not_an_album(client, auth, deezer, session_factory):
    playlist_id = import_playlist(client, auth, ref=PLAYLIST).json()["playlist"]["playlist_id"]
    rate(session_factory, playlist_id, {t["id"]: 900 for t in deezer.tracks})
    assert album(client, auth).status_code == 404
    assert search(client, auth).json() == []


def test_signed_out_people_see_nothing(client):
    assert search(client, {}).status_code == album(client, {}).status_code == 401
