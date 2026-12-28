"""The album of the week and the song of the day: how they are chosen, and how administrators plan them."""

from collections import Counter
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, update
from test_admin import admin, settings  # noqa: F401  (fixtures)
from test_api import API

from app.models import Album, Featured
from app.services import featured_service
from app.services.activity_service import today
from app.services.cleanup_service import ALBUM_KEPT, CleanupService
from app.services.featured_choice import ARTIST_RESTS, MUSIC_RESTS, Candidate, Shown, candidates_for, choose
from app.services.featured_service import FeaturedService, current

DAY = timedelta(days=1)
WEEK = 7 * DAY


def some(n: int, *, artist: str | None = None, appeal: float = 1.0, style: str = "") -> Candidate:
    return Candidate(n, f"Song {n}", artist or f"Artist {n}", n, f"Album {n}", None, style, appeal)


def in_turn(kind, candidates, turns: int) -> list[Candidate]:
    shown, found = [], []
    for turn in range(turns):
        one = choose(kind, turn, candidates, shown)
        shown.append(Shown(turn, one.deezer_id, one.artist))
        found.append(one)
    return found


@pytest.mark.parametrize("kind", ["album", "track"])
def test_an_artist_rests_fourteen_turns_and_their_music_longer(kind):
    found = in_turn(kind, candidates_for(kind), 400)
    for i, one in enumerate(found):
        assert one.artist not in {b.artist for b in found[max(0, i - 13) : i]}
        assert one.deezer_id not in {b.deezer_id for b in found[max(0, i - MUSIC_RESTS[kind] + 1) : i]}


@pytest.mark.parametrize("kind", ["album", "track"])
def test_a_year_is_varied(kind):
    found = in_turn(kind, candidates_for(kind), 52 if kind == "album" else 365)
    assert len({c.artist for c in found}) > len(found) / 3
    styles = Counter(c.style for c in found)
    assert styles.most_common(1)[0][1] < len(found) / 2


def test_the_more_popular_the_more_often():
    known, others = some(1, appeal=20), [some(n) for n in range(2, 40)]
    firsts = Counter(choose("track", turn, [known, *others], []).deezer_id for turn in range(300))
    assert firsts[1] == max(firsts.values()) and 60 < firsts[1] < 160


def test_what_is_planned_later_is_not_chosen_just_before():
    both = [some(1, artist="Beyoncé"), some(2, artist="beyonce"), some(3)]
    assert choose("track", 10, both, [Shown(10 + ARTIST_RESTS - 1, 1, "Beyoncé")]).deezer_id == 3
    assert choose("track", 10, both[:2], [Shown(10 + ARTIST_RESTS - 1, 1, "Beyoncé")]) is None
    assert choose("track", 10, both[:2], [Shown(10 + ARTIST_RESTS, 1, "Beyoncé")]).deezer_id == 2


def test_the_same_style_seldom_follows_itself():
    rock, pop = [some(n, style="rock") for n in range(1, 21)], [some(n, style="pop") for n in range(21, 41)]
    after_rock = [choose("track", t, [*rock, *pop], [Shown(t - 1, 1, "Artist 1")]).style for t in range(200)]
    assert after_rock.count("pop") > 130


# --- on the site ---


@pytest.fixture
def on(monkeypatch):
    """Moves to another day, from today."""
    return lambda n: monkeypatch.setattr(featured_service, "today", lambda: today() + n * DAY)


def coming(client, admin, kind) -> list[dict]:  # noqa: F811
    res = client.get(f"{API}/admin/featured/{kind}", headers=admin)
    assert res.status_code == 200, res.text
    return res.json()


def plan(client, admin, kind, day, deezer_id) -> int:  # noqa: F811
    path = f"{API}/admin/featured/{kind}/{day}"
    return client.put(path, json={"deezer_id": deezer_id}, headers=admin).status_code


def test_the_album_of_this_week_and_those_around_it(client, on):
    def weeks():
        return client.get(f"{API}/home/weeks").json()

    monday = current("album")
    first = weeks()
    assert [w["day"] for w in first] == [str(monday + n * WEEK) for n in range(5)]
    assert weeks() == first
    on(7)
    then = weeks()
    assert then[:5] == first and then[5]["day"] == str(monday + 5 * WEEK)


@pytest.mark.parametrize(("kind", "step"), [("album", 7), ("track", 1)])
def test_what_is_told_to_come_comes(client, admin, session_factory, on, kind, step):  # noqa: F811
    told = [(c["day"], c["deezer_id"]) for c in coming(client, admin, kind)]
    came = []
    for n in range(len(told)):
        on(n * step)
        with session_factory() as db:
            row = FeaturedService().of_today(db, kind)
            came.append((str(row.day), row.deezer_id))
    assert came == told


def test_an_administrator_plans_and_changes_their_mind(client, admin, deezer, on):  # noqa: F811
    before = coming(client, admin, "track")
    day = before[3]["day"]
    assert plan(client, admin, "track", day, 912) == 204
    after = coming(client, admin, "track")
    assert after[3] == {
        "day": day,
        "deezer_id": 912,
        "title": "Track 912",
        "artist": "Artist 912",
        "album_id": 9,
        "album": "Album",
        "cover_url": "https://covers.test/912.jpg",
        "is_planned": True,
    }
    assert [c["is_planned"] for c in after].count(True) == 1
    assert after[:3] == before[:3], "nothing of it changes what comes before"
    assert client.delete(f"{API}/admin/featured/track/{day}", headers=admin).status_code == 204
    assert coming(client, admin, "track") == before
    # What everyone sees today, too, and it is then not to be taken away.
    assert plan(client, admin, "track", today(), 913) == 204
    client.delete(f"{API}/admin/featured/track/{today()}", headers=admin)
    assert coming(client, admin, "track")[0]["deezer_id"] == 913


@pytest.mark.parametrize("kind", ["album", "track"])
def test_another_one_is_drawn(client, admin, kind):  # noqa: F811
    def draw(path):
        return client.post(f"{API}/admin/featured/{kind}/{path}draw", headers=admin).status_code

    before = coming(client, admin, kind)
    assert draw(f"{before[0]['day']}/") == 204
    now = coming(client, admin, kind)
    assert now[0]["deezer_id"] != before[0]["deezer_id"], "what shows already, too"
    assert client.get(f"{API}/home/weeks").json()[0]["day"] == str(current("album"))
    assert draw(f"{before[3]['day']}/") == 204
    then = coming(client, admin, kind)
    assert then[3]["deezer_id"] != now[3]["deezer_id"]
    assert (then[:3], then[4:]) == (now[:3], now[4:]), "the others stay"
    assert not any(c["is_planned"] for c in then)
    assert draw(f"{current(kind) - DAY}/") == 422


def test_all_those_to_come_are_drawn_again_but_not_what_is_planned(client, admin, deezer):  # noqa: F811
    before = coming(client, admin, "track")
    assert plan(client, admin, "track", before[2]["day"], 912) == 204
    before = coming(client, admin, "track")
    assert client.post(f"{API}/admin/featured/track/draw", headers=admin).status_code == 204
    after = coming(client, admin, "track")
    assert (after[0], after[2]) == (before[0], before[2])
    for i, (old, new) in enumerate(zip(before, after, strict=True)):
        assert i in (0, 2) or old["deezer_id"] != new["deezer_id"]
        assert new["artist"] not in {c["artist"] for c in after[max(0, i - 13) : i]}


def test_what_was_drawn_again_leaves_room_for_what_is_planned(client, admin, session_factory, deezer):  # noqa: F811
    days = [c["day"] for c in coming(client, admin, "track")]
    with session_factory() as db:
        same = dict(kind="track", title="Same", artist="Artist 912", album_id=9, album="Album", is_planned=False)
        db.add(Featured(day=current("track") + 4 * DAY, deezer_id=1, **same))
        db.commit()
    assert coming(client, admin, "track")[4]["title"] == "Same"
    assert plan(client, admin, "track", days[6], 912) == 204
    after = coming(client, admin, "track")
    assert after[4]["title"] != "Same" and after[6]["deezer_id"] == 912


def test_only_the_days_shown_can_be_planned(client, admin, deezer):  # noqa: F811
    monday = current("album")
    for day in (monday + DAY, monday - WEEK, monday + 10 * WEEK):
        assert plan(client, admin, "album", day, 9) == 422
    assert deezer.calls == []
    assert plan(client, admin, "album", monday + WEEK, 9) == 204
    assert (coming(client, admin, "album")[1]["title"]) == "Discovery"
    assert client.get(f"{API}/home/weeks").json()[1]["deezer_id"] == 9


def test_search_on_deezer(client, admin, deezer):  # noqa: F811
    deezer.found = [
        {"id": 5, "title": "Moon Safari", "artist": {"name": "Air"}, "cover_big": None, "nb_tracks": 10},
        {"id": 6, "title": "A single", "artist": {"name": "Air"}, "cover_big": None, "nb_tracks": 1},
        {"id": 7, "title": "Moon safari", "artist": {"name": "Air"}, "cover_big": None, "nb_tracks": 12},
        {"id": 8, "title": "Talkie Walkie", "artist": {"name": "Air"}, "cover_big": None, "nb_tracks": 10},
    ]

    def search(kind):
        return client.get(f"{API}/admin/featured/{kind}/search", params={"q": " air "}, headers=admin).json()

    assert [(a["deezer_id"], a["title"], a["day"]) for a in search("album")] == [
        (5, "Moon Safari", None),
        (8, "Talkie Walkie", None),
    ]
    assert [t["deezer_id"] for t in search("track")] == [101, 102, 103, 104]
    assert deezer.calls == ["search air", "search air"]


def test_what_shows_is_already_here(client, auth, admin, deezer, prepares, session_factory, on):  # noqa: F811
    prepares()

    def albums() -> set[int]:
        with session_factory() as db:
            return set(db.scalars(select(Album.album_id)))

    client.get(f"{API}/home/weeks")
    weeks, days = coming(client, admin, "album"), coming(client, admin, "track")
    soon = {c["album_id"] for c in [*weeks[:2], *days[:7]]}
    assert albums() == soon
    asked = len(deezer.calls)
    client.get(f"{API}/home/weeks")
    assert len(deezer.calls) == asked, "once a day"

    shown, next_one = weeks[0]["album_id"], weeks[1]["album_id"]
    page = client.get(f"{API}/albums/{shown}", headers=auth)
    assert page.status_code == 200 and page.json()["nb_people"] == 0
    assert client.get(f"{API}/albums/{next_one}", headers=auth).status_code == 404, "not before its week"

    # Planned by an administrator, it does not wait for the next day.
    assert plan(client, admin, "track", days[1]["day"], 912) == 204
    assert 9 in albums()


def test_deezer_that_does_not_answer_is_asked_again(client, deezer, prepares, session_factory):
    prepares()
    deezer.down = True
    assert client.get(f"{API}/home/weeks").status_code == 200
    assert featured_service._looked_on is None
    deezer.down = False
    client.get(f"{API}/home/weeks")
    assert featured_service._looked_on == today()


def test_the_cleanup_leaves_what_shows(client, deezer, prepares, session_factory):
    prepares()
    shown = client.get(f"{API}/home/weeks").json()[0]["album_id"]
    with session_factory() as db:
        db.execute(update(Album).values(synced_at=datetime.now(UTC) - ALBUM_KEPT - DAY))
        db.commit()
        CleanupService._delete_albums(db)
        assert db.scalars(select(Album.album_id)).all() == [shown]


def test_two_first_visits_at_once_agree(session_factory, monkeypatch):
    ahead = FeaturedService._ahead

    def slowly(db, kind, count):
        found = ahead(db, kind, count)
        with session_factory() as other:
            music = {"title": "Other", "artist": "Other", "album": "Other", "album_id": 1, "is_planned": False}
            other.add(Featured(kind=kind, day=current(kind), deezer_id=105, **music))
            other.commit()
        return found

    monkeypatch.setattr(FeaturedService, "_ahead", staticmethod(slowly))
    with session_factory() as db:
        assert FeaturedService().of_today(db, "track").deezer_id == 105
