from datetime import UTC, datetime, timedelta

import numpy as np
import pytest
from conftest import deezer_track, preview_url, refresh_figures, sign_up
from sqlalchemy import delete, update
from test_albums import ALBUM, PLAYLIST
from test_api import API, expire_previews, guest, import_playlist
from test_profiles import hide, rate, show_to

from app.core.config import get_settings
from app.core.limits import Limit
from app.models import Album, AppUser
from app.services import album_service
from app.services.cleanup_service import ALBUM_KEPT, CleanupService
from app.services.common_ranking import Opinion, common_ranking, measure
from app.services.rating_service import SPREAD, TrackRating, count_favourites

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


def search(client, headers, q, where=""):
    return client.get(f"{API}/albums{where}", params={"q": q}, headers=headers)


def scores(client, headers) -> dict[int, float | None]:
    return {t["track"]["track_id"]: t["score"] for t in album(client, headers).json()["tracks"]}


def opinions(ratings: dict[int, float], doubt: float = 60) -> dict[int, Opinion]:
    return {track_id: Opinion(rating, doubt) for track_id, rating in ratings.items()}


def score_of(people: list[dict[int, Opinion]], track_id: int = 1) -> float:
    return common_ranking(people, at_least=1)[track_id].score


def test_the_gaps_count_not_only_the_places():
    narrow = [opinions({1: 840, 2: 800, 3: 760})] * 10
    wide = [opinions({1: 1200, 2: 800, 3: 400})] * 10
    assert 0.5 < score_of(narrow) < 0.65
    assert score_of(wide) > 0.85
    assert score_of(wide, 2) == pytest.approx(0.5, abs=0.01)


def test_only_the_gaps_of_a_person_count_not_their_level():
    """Someone who only ranked the best tracks does not lower them: their ratings are around the middle too."""
    everything = [opinions({1: 1100, 2: 1000, 3: 700, 4: 400})] * 10
    best_only = [opinions({1: 850, 2: 750})] * 10
    alone, together = (common_ranking(people, at_least=1) for people in (everything, everything + best_only))
    assert together[2].score == pytest.approx(alone[2].score, abs=0.03)


def test_a_sure_ranking_weighs_more_without_deciding_alone():
    likes_first, likes_second = {1: 1000, 2: 800, 3: 600}, {1: 800, 2: 1000, 3: 600}
    assert score_of([opinions(likes_first, 60), opinions(likes_second, 200)]) > score_of(
        [opinions(likes_first, 60), opinions(likes_second, 200)], 2
    )
    # Three people against one, even one who played far more.
    crowd = [opinions(likes_second, 90)] * 3 + [opinions(likes_first, 20)]
    assert score_of(crowd, 2) > score_of(crowd, 1)


def test_people_who_do_not_agree_bring_the_scores_closer():
    one_taste = [opinions({1: 1000, 2: 800, 3: 600})] * 10
    two_tastes = [opinions({1: 1400, 2: 800, 3: 200})] * 5 + [opinions({1: 600, 2: 800, 3: 1000})] * 5
    assert 0.5 < score_of(two_tastes) < score_of(one_taste)
    assert common_ranking(two_tastes, at_least=1)[1].track.doubt > common_ranking(one_taste, at_least=1)[1].track.doubt


def test_the_hold_on_a_rating_is_taken_back():
    """A few duels leave the ratings near their start, which is not an opinion."""
    values, said = measure(np.array([860.0, 800.0]), np.array([200.0, 300.0]), np.array([SPREAD, SPREAD]))
    assert values[0] > 60 and 1 / said[0] > 200**2
    assert (values[1], said[1]) == (0, 0)


def test_a_track_that_too_few_people_ranked_has_no_score():
    people = [opinions({1: 900, 2: 800, 3: 700}), opinions({1: 900, 2: 800})]
    assert common_ranking(people, at_least=2).keys() == {1, 2}
    assert common_ranking(people, at_least=3) == common_ranking([], at_least=1) == {}


def test_duels_that_say_nothing_give_even_scores():
    assert score_of([opinions({1: 800, 2: 800, 3: 800}, doubt=300)]) == 0.5


def test_the_common_ranking_of_an_album(client, fans, session_factory):
    rate(session_factory, fans[0][1], {i: i for i in TRACKS})
    body = album(client, fans[0][0]).json()
    assert (body["title"], body["artist"], body["nb_people"]) == (
        "Discovery",
        "Daft Punk",
        ENOUGH,
    )
    assert [t["track"]["track_id"] for t in body["tracks"]] == list(TRACKS)
    assert sorted(t["position"] for t in body["tracks"]) == list(range(1, len(TRACKS) + 1))
    found = [t["score"] for t in body["tracks"]]
    assert found == sorted(found, reverse=True) and found[2] == pytest.approx(0.5)
    # A few points apart: nobody could tell them apart, and the page says so.
    assert len({t["tie_group"] for t in body["tracks"]}) == 1 and body["nb_favourites"] == 0


def test_the_favourite_of_everyone_stands_out(client, fans, session_factory):
    for _, playlist_id in fans:
        rate(session_factory, playlist_id, {1: 1500, 2: 830, 3: 810, 4: 790, 5: 770})
    body = album(client, fans[0][0]).json()
    assert body["nb_favourites"] == 1
    assert body["tracks"][0]["tie_group"] is None and body["tracks"][0]["score"] > 0.9


def test_several_favourites_stand_out_together():
    others = [900, 860, 840, 800, 790, 760, 740, 700, 650]

    def count(*leaders: float, doubt: float = 40) -> int:
        return count_favourites([TrackRating(r, doubt) for r in (*leaders, *others)])

    assert count(1400) == 1
    assert count(1420, 1380) == 2
    assert count(1420, 1400, 1380) == 3
    # An ordinary first track, and one far ahead that the duels do not prove yet.
    assert count(930) == count(1400, doubt=300) == 0
    # A short album has fewer of them.
    assert count_favourites([TrackRating(r, 40) for r in (1400, 1390, 800, 790, 780)]) == 0
    assert count_favourites([TrackRating(1400, 40)]) == count_favourites([]) == 0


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


@pytest.mark.parametrize("case", ["hidden", "friends", "private", "inactive", "barely started"])
def test_who_does_not_count(client, fans, session_factory, case):
    headers, playlist_id = fans[0]
    if case == "hidden":
        hide(client, headers, playlist_id)
    elif case == "inactive":
        with session_factory() as db:
            db.execute(update(AppUser).where(AppUser.username == "fan0").values(is_active=False))
            refresh_figures(db)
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
    assert scores(client, visitor)[1] > 0.5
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
    # The songs of an album, not those of a ranking: hiding the rankings changes nothing.
    for headers, playlist_id in fans:
        hide(client, headers, playlist_id)
    assert client.get(f"{API}/tracks/1/preview", headers=visitor).status_code == 200


def test_a_hidden_ranking_does_not_show_that_the_album_is_here(client, fans):
    for headers, playlist_id in fans:
        hide(client, headers, playlist_id)
    stranger = sign_up(client, "tom")
    hidden, unknown = album(client, stranger).json(), album(client, stranger, 999).json()
    assert {**hidden, "album_id": 999} == unknown and hidden["nb_people"] == 0
    assert search(client, stranger, "discovery").json() == []
    # One can still come from one's own ranking.
    assert album(client, fans[0][0]).json()["nb_people"] == 0


def test_the_songs_of_an_album_nobody_ranks(client, auth, deezer, session_factory):
    res = album(client, auth, 777).json()
    assert [t["track"]["track_id"] for t in res["tracks"]] == [t["id"] for t in deezer.tracks]
    assert {t["score"] for t in res["tracks"]} == {None} and res["nb_people"] == 0
    assert client.get(f"{API}/playlists", headers=auth).json() == [], "looking adds nothing"
    asked = len(deezer.calls)
    assert album(client, auth, 777).json() == res and len(deezer.calls) == asked, "taken once"
    assert client.get(f"{API}/tracks/{deezer.tracks[0]['id']}/preview", headers=auth).status_code == 200
    with session_factory() as db:
        db.execute(update(Album).values(synced_at=datetime.now(UTC) - 2 * ALBUM_KEPT))
        db.commit()
        CleanupService._delete_albums(db)
        assert db.get(Album, 777) is None


def test_opening_unknown_albums_has_a_limit(client, auth, deezer, monkeypatch):
    monkeypatch.setattr("app.api.v1.endpoints.albums.OPENED_ALBUM", Limit("open-album", person={60: 2}))
    assert [album(client, auth, i).status_code for i in (1, 2, 2, 3)] == [200, 200, 200, 429]


@pytest.mark.parametrize(
    ("q", "found"), [("DÍSCO", 1), ("punk discovery", 1), ("daft homework", 0), ("%", 0), ("_", 0)]
)
def test_search_here(client, fans, deezer, q, found):
    deezer.calls.clear()
    assert [a["nb_people"] for a in search(client, fans[0][0], q).json()] == [ENOUGH] * found
    assert deezer.calls == []


def discover(client, headers) -> list[dict]:
    return client.get(f"{API}/albums/discover", headers=headers).json()


def test_a_draw_only_shows_what_one_neither_has_nor_put_away(client, fans):
    newcomer = sign_up(client, "newcomer")
    assert [(a["title"], a["nb_people"]) for a in discover(client, newcomer)] == [("Discovery", ENOUGH)]
    assert discover(client, fans[0][0]) == []
    away = {"kind": "album", "target_id": 12345}
    assert client.post(f"{API}/put-away", json=away, headers=newcomer).status_code < 300
    assert discover(client, newcomer) == []


def test_a_draw_goes_through_all_that_is_here(client, auth, session_factory):
    """The most ranked albums come more often, and each of the others comes one day."""
    with session_factory() as db:
        db.add_all(
            Album(album_id=i, title=f"Album {i}", artist="Someone", nb_people=1000 - i if i <= 400 else 0)
            for i in range(1, 1001)
        )
        db.commit()
    draws = [{a["album_id"] for a in discover(client, auth)} for _ in range(60)]
    assert {len(draw) for draw in draws} <= set(range(20, 31)) and draws[0] != draws[1]
    # Ranked, but not among the most ranked, and never ranked.
    popular, others = (sum(len(draw & among) for draw in draws) for among in ({*range(1, 201)}, {*range(201, 1001)}))
    assert popular > others > 200
    assert any(draw & {*range(401, 1001)} for draw in draws)
    with session_factory() as db:
        # Nobody ranks them for real.
        db.execute(delete(Album))
        db.commit()


def test_the_search_needs_a_word(client, auth):
    assert search(client, auth, "  ").status_code == 422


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
    assert album(client, auth).json()["nb_people"] == 0
    assert search(client, auth, "discovery").json() == []


def test_signed_out_people_see_nothing(client):
    assert search(client, {}, "daft").status_code == album(client, {}).status_code == 401


def test_the_ranking_of_a_popular_album_is_kept_for_a_while(client, fans, session_factory, monkeypatch):
    monkeypatch.setattr(album_service, "COMPUTED_FOR_EACH_VISIT", ENOUGH - 1)
    who = fans[0][0]
    first = scores(client, who)
    assert first[1] > first[5]
    for _, playlist_id in fans:
        rate(session_factory, playlist_id, {i: i for i in TRACKS})
    assert scores(client, who) == first, "the one computed at the first visit"
    monkeypatch.setattr(album_service, "KEPT", timedelta(0))
    assert scores(client, who)[1] < 0.5


def test_people_drawn_by_lot_stand_for_everyone(client, fans, monkeypatch):
    monkeypatch.setattr(album_service, "MOST_PEOPLE", ENOUGH - 1)
    monkeypatch.setattr(get_settings(), "min_people_for_common_scores", ENOUGH - 1)
    assert None not in scores(client, fans[0][0]).values()
    assert album(client, fans[0][0]).json()["nb_people"] == ENOUGH
