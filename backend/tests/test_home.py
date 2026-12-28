from datetime import UTC, date, datetime, timedelta
from itertools import count

import pytest
from conftest import POSTGRES_URL, code_of, deezer_track, sign_up
from sqlalchemy import event, select, update
from test_albums import ALBUM
from test_api import API, answer, guest, import_playlist, undo
from test_groups import create, join
from test_profiles import befriend, hide, rate, show_to
from test_queries import assert_no_table_is_read_whole
from test_social import my_id
from test_together import LINK, TRACKS, rank

from app.models import Album, Comparison, DaySong, Track
from app.services import home_service
from app.services.common_ranking import CommonTrack
from app.services.day_song_service import DaySongService, candidate_of
from app.services.division_service import division_of_the_day, divisions
from app.services.group_service import telling_moves
from app.services.rating_service import TrackRating
from app.services.together_service import places_won

DAY = date(2026, 12, 27)

# --- the choice of the duel ---


def ranked(*track_ids: int, doubt: float = 50) -> dict[int, TrackRating]:
    """Best first, each clearly above the next one."""
    return {t: TrackRating(1000 - 200 * i, doubt) for i, t in enumerate(track_ids)}


UNSURE = ranked(1, 2, 3, doubt=300)


def test_the_two_camps_are_as_equal_as_possible():
    people = {1: ranked(1, 2, 3), 2: ranked(1, 3, 2), 3: ranked(1, 2, 3), 4: ranked(3, 2, 1)}
    best = division_of_the_day(divisions(7, UNSURE, people), DAY)
    assert best is not None
    assert (best.pair, best.camps) == ((2, 3), ([1, 3], [2, 4]))
    assert best.share == 0.5


def test_it_takes_two_people_who_disagree_for_sure():
    assert divisions(7, UNSURE, {1: ranked(1, 2)}) == []
    assert divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(1, 2)}) == []
    assert divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(2, 1, doubt=300)}) == []
    assert len(divisions(7, UNSURE, {1: ranked(1, 2), 2: ranked(2, 1)})) == 1


def test_the_duel_still_teaches_something():
    people = {1: ranked(1, 2), 2: ranked(2, 1)}
    assert divisions(7, UNSURE, people, played={frozenset((2, 1))}) == []
    assert divisions(7, ranked(1, 2), people) == []  # settled in my ranking
    assert divisions(7, ranked(1, doubt=300), people) == []  # I do not have the other one


def test_another_duel_each_day():
    mine = ranked(*range(1, 9), doubt=600)
    found = divisions(7, mine, {1: ranked(*range(1, 9)), 2: ranked(*range(8, 0, -1))})
    today = division_of_the_day(found, DAY)
    assert today == division_of_the_day(found[::-1], DAY)
    assert today.pair != division_of_the_day(found, DAY + timedelta(1), last=today.pair).pair
    assert division_of_the_day([today], DAY, last=today.pair) == today  # alone, it comes back
    assert division_of_the_day([], DAY) is None


# --- the route ---


def home(client, auth) -> dict:
    res = client.get(f"{API}/home/today", headers=auth)
    assert res.status_code == 200, res.text
    return res.json()


def names(people: list[dict]) -> list[str]:
    return [p["username"] for p in people]


@pytest.fixture
def album(client, deezer, session_factory):
    """Someone ranks an album of six songs, those given first; the others keep their order."""

    def add(who, album_id: int, *first: int, doubt: float = 60, gap: int = 200) -> int:
        songs = [album_id * 100 + i for i in range(1, 7)]
        deezer.tracks = [deezer_track(i) for i in songs]
        res = import_playlist(client, who, ref=f"https://www.deezer.com/album/{album_id}")
        with session_factory() as db:
            db.execute(update(Album).where(Album.album_id == album_id).values(title=f"Album {album_id}"))
            db.commit()
        order = [album_id * 100 + i for i in first]
        order += [i for i in songs if i not in order]
        playlist_id = res.json()["playlist"]["playlist_id"]
        rate(session_factory, playlist_id, {t: 1500 - gap * i for i, t in enumerate(order)}, doubt=doubt)
        return playlist_id

    return add


@pytest.fixture
def friends(client, auth) -> dict[str, dict[str, str]]:
    who = {name: sign_up(client, name) for name in ("max", "zoe")}
    for friend in who.values():
        befriend(client, auth, friend)
    return who


@pytest.fixture
def split(auth, friends, album) -> int:
    """Max and Zoe agree on everything, except on the first two songs. Mine is still unsure."""
    mine = album(auth, 1, doubt=300, gap=20)
    album(friends["max"], 1, 1, 2)
    album(friends["zoe"], 1, 2, 1)
    return mine


def test_a_duel_that_divides_friends(client, auth, split):
    duel = home(client, auth)["duel"]
    assert (duel["playlist_id"], duel["track_a"]["track"]["track_id"], duel["track_b"]["track"]["track_id"]) == (
        split,
        101,
        102,
    )
    assert (names(duel["friends_a"]), names(duel["friends_b"])) == (["max"], ["zoe"])
    assert (duel["share_a"], duel["chosen"], duel["comparison_id"]) == (None, None, None)


def test_the_answer_is_an_ordinary_duel_and_the_part_stays(client, auth, split):
    before = home(client, auth)["duel"]
    # The other way round, as an ordinary duel may ask it.
    comparison_id = answer(client, auth, split, 102, 101, "A+")
    after = home(client, auth)["duel"]
    assert (after["chosen"], after["comparison_id"]) == ("B", comparison_id)
    assert names(after["friends_b"]) == ["zoe"]
    assert after["track_a"]["track"] == before["track_a"]["track"]

    # Another duel since: it can no longer be undone, but it is still told.
    other = answer(client, auth, split, 103, 104)
    assert (home(client, auth)["duel"]["chosen"], home(client, auth)["duel"]["comparison_id"]) == ("B", None)
    assert undo(client, auth, other) == undo(client, auth, comparison_id) == 200
    assert home(client, auth)["duel"]["chosen"] is None


def test_the_day_does_not_change_when_friends_play(client, auth, friends, split, session_factory, monkeypatch):
    today = home(client, auth)
    rate(session_factory, split, {101: 5000, 102: 0}, doubt=10)  # settled by now
    assert home(client, auth)["duel"]["track_a"]["track"] == today["duel"]["track_a"]["track"]
    monkeypatch.setattr(home_service, "today", lambda: DAY + timedelta(400))
    assert home(client, auth)["duel"] is None


@pytest.mark.parametrize("why", ["hidden", "private", "blocked", "friend no more"])
def test_a_ranking_that_i_may_not_see_tells_nothing(client, auth, friends, split, album, why):
    album(friends["zoe"], 2, 1)
    assert home(client, auth)["duel"]
    zoe = friends["zoe"]
    if why == "hidden":
        for playlist in client.get(f"{API}/playlists", headers=zoe).json():
            hide(client, zoe, playlist["playlist_id"])
    elif why == "private":
        show_to(client, zoe, "private")
    elif why == "blocked":
        assert client.post(f"{API}/blocks", json={"code": code_of("lea")}, headers=zoe).status_code < 300
    else:
        me = client.get(f"{API}/users/me", headers=zoe).json()["user_id"]
        assert client.delete(f"{API}/friends/{me}", headers=auth).status_code < 300
    assert home(client, auth) == {"duel": None, "song": None, "day_song": None, "group": None}


def test_an_answer_to_reveal_waits(client, auth, friends, split):
    assert home(client, auth)["duel"]
    link = client.post(f"{API}/playlists/{split}/invites", json={"befriends": False}, headers=auth).json()["token"]
    client.post(f"{API}/invites/{link}/start", headers=friends["zoe"])
    assert client.get(f"{API}/invites/{link}/comparison", headers=friends["zoe"]).status_code == 200
    assert home(client, auth)["duel"] is None
    who = {"person": client.get(f"{API}/users/me", headers=friends["zoe"]).json()["user_id"]}
    assert client.get(f"{API}/invites/{link}/comparison", params=who, headers=auth).status_code == 200
    assert home(client, auth)["duel"]


@pytest.fixture
def crowd(client, album, session_factory, monkeypatch):
    """People without any link with me: half prefer the first song, half the second."""
    monkeypatch.setattr(home_service, "ENOUGH_PEOPLE", 4)
    number = count()

    def add(album_id: int, *sizes: int) -> None:
        for first, size in zip(((1, 2), (2, 1)), sizes, strict=True):
            for _ in range(size):
                album(sign_up(client, f"p{next(number)}"), album_id, *first)

    return add


def test_without_friends_the_duel_divides_everyone(client, deezer, album, crowd):
    me = guest(client)
    mine = album(me, 1, doubt=300, gap=20)
    crowd(1, 1, 2)
    assert home(client, me)["duel"] is None  # too few people
    crowd(1, 1, 0)
    duel = home(client, me)["duel"]
    assert (duel["playlist_id"], duel["share_a"], duel["friends_a"], duel["friends_b"]) == (mine, 0.5, [], [])
    answer(client, me, mine, 101, 102, "B")
    assert (home(client, me)["duel"]["chosen"], home(client, me)["duel"]["share_a"]) == ("B", 0.5)


def test_nearly_everyone_agreeing_is_not_a_division(client, album, crowd):
    me = guest(client)
    album(me, 1, doubt=300, gap=20)
    crowd(1, 4, 1)
    assert home(client, me)["duel"] is None


# --- the song ---


@pytest.fixture
def loved(auth, friends, album, session_factory):
    """Zoe puts one song far above the others of an album that I do not have."""

    def add(album_id: int, song: int, who: str = "zoe") -> int:
        playlist_id = album(friends[who], album_id, song, gap=20)
        rate(session_factory, playlist_id, {album_id * 100 + song: 3000})
        return playlist_id

    return add


def test_a_song_that_a_friend_loves(client, auth, loved):
    theirs = loved(2, 4)
    song = home(client, auth)["song"]
    assert (song["friend"]["username"], song["track"]["track_id"], song["playlist_id"]) == ("zoe", 204, theirs)
    assert (song["kind"], song["deezer_id"], song["title"]) == ("album", 2, "Album 2")


def test_an_ordinary_first_song_is_not_shown(client, auth, friends, album):
    album(friends["zoe"], 2, 1, gap=20)
    assert home(client, auth)["song"] is None


def test_what_i_have_or_put_away_gives_way(client, auth, album, loved):
    loved(2, 4)
    loved(3, 5)
    first = home(client, auth)["song"]["deezer_id"]
    away = {"kind": "album", "target_id": first}
    assert client.post(f"{API}/put-away", json=away, headers=auth).status_code < 300
    second = home(client, auth)["song"]["deezer_id"]
    assert {first, second} == {2, 3}
    album(auth, second)
    assert home(client, auth)["song"] is None


def test_the_closest_friends_first_then_another_each_day(client, auth, friends, album, loved, monkeypatch):
    album(auth, 1, 1, 2, 3)
    album(friends["max"], 1, 6, 5, 4)
    album(friends["zoe"], 1, 1, 2, 3)
    loved(2, 4, "max")
    loved(3, 5, "zoe")
    shown = []
    for i in range(4):
        monkeypatch.setattr(home_service, "today", lambda i=i: DAY + timedelta(i))
        shown.append(home(client, auth)["song"]["friend"]["username"])
    assert shown in (["zoe", "max"] * 2, ["max", "zoe"] * 2)
    monkeypatch.setattr(home_service, "FRIENDS_IN_TURN", 1)
    monkeypatch.setattr(home_service, "today", lambda: DAY + timedelta(9))
    assert home(client, auth)["song"]["friend"]["username"] == "zoe"


# --- the song of the day ---


def test_the_first_song_of_an_album_then_the_next_ones():
    common = {t: CommonTrack(TrackRating(1000 - 200 * t, 50), 1 - t / 10) for t in (1, 2, 3, 4)}

    def found(shown, playable=(1, 2, 3, 4), nb_tracks=4):
        return candidate_of(common, nb_tracks=nb_tracks, playable=playable, shown=shown)

    assert (found({}).track_id, found({}).was_shown, found({}).is_clear) == (1, False, True)
    assert not found({}, nb_tracks=5).is_clear, "the missing one may be a favourite"
    assert found({1: DAY}).track_id == found({}, playable=(2, 3)).track_id == 2
    again = found({1: DAY, 2: DAY - timedelta(1), 3: DAY})
    assert (again.track_id, again.was_shown) == (2, True), "never the fourth"
    assert found({}, playable=(4,)) is None
    common[2] = CommonTrack(TrackRating(799, 50), 0.8)
    assert not found({}).is_clear


@pytest.fixture
def ranked_by_all(client, album):
    """An album that five strangers rank, best first."""
    number = count()

    def add(album_id: int, *first: int, people: int = 5) -> None:
        for _ in range(people):
            album(sign_up(client, f"q{next(number)}"), album_id, *first)

    return add


@pytest.fixture
def on_day(monkeypatch):
    return lambda n: monkeypatch.setattr(home_service, "today", lambda: DAY + timedelta(n))


def by(session_factory, artist: str, album_id: int, *songs: int) -> None:
    """The album is by this artist, and so are these songs, or all of them."""
    ids = [album_id * 100 + i for i in songs or range(1, 7)]
    with session_factory() as db:
        db.get_one(Album, album_id).artist = artist
        db.execute(update(Track).where(Track.track_id.in_(ids)).values(artist=artist))
        db.commit()


def test_the_same_song_for_everyone(client, auth, album, ranked_by_all):
    ranked_by_all(1, 3, people=4)
    assert home(client, auth)["day_song"] is None, "the taste of a few"
    ranked_by_all(1, 3, people=1)
    song = home(client, auth)["day_song"]
    assert (song["track"]["track_id"], song["album_id"], song["title"]) == (103, 1, "Album 1")
    assert {song[k] for k in ("friend", "friend_place", "my_place", "like_title", "like_place")} == {None}
    # Another album that more people rank changes nothing until tomorrow.
    ranked_by_all(2, 4, people=6)
    assert home(client, auth)["day_song"] == home(client, guest(client))["day_song"] == song


def test_two_first_visits_at_once_agree(client, auth, ranked_by_all, session_factory, monkeypatch):
    ranked_by_all(1, 3)
    choose = DaySongService._choose

    def slowly(db, day):
        with session_factory() as other:
            other.add(DaySong(day=day, track_id=105, album_id=1))
            other.commit()
        return choose(db, day)

    monkeypatch.setattr(DaySongService, "_choose", staticmethod(slowly))
    assert home(client, auth)["day_song"]["track"]["track_id"] == 105


def test_a_song_does_not_come_back_while_there_are_others(client, auth, ranked_by_all, on_day):
    ranked_by_all(1, 1, 2, 3, people=6)
    ranked_by_all(2, 1, 2, 3)
    shown = []
    for n in range(7):
        on_day(n)
        shown.append(home(client, auth)["day_song"]["track"]["track_id"])
    assert shown == [101, 201, 102, 202, 103, 203, 101]


def test_an_artist_rests(client, auth, ranked_by_all, session_factory, on_day):
    for album_id, people, artist in ((1, 7, "Air"), (2, 6, "Air"), (3, 5, "Moby")):
        ranked_by_all(album_id, 1, people=people)
        by(session_factory, artist, album_id)
    shown = []
    for n in (0, 1, 2, 20):
        on_day(n)
        shown.append(home(client, auth)["day_song"]["album_id"])
    assert shown == [1, 3, 2, 1], "on the third day, nobody else is left"


def test_what_a_friend_and_i_think_of_it(client, auth, friends, album, ranked_by_all, session_factory):
    ranked_by_all(1, 1)
    album(auth, 2, 1, 2, 3)
    album(friends["max"], 2, 6, 5, 4)
    album(friends["zoe"], 2, 1, 2, 3)
    album(friends["max"], 1, 1)
    song = home(client, auth)["day_song"]
    assert (song["friend"]["username"], song["friend_place"], song["my_place"]) == ("max", 1, None)
    theirs = album(friends["zoe"], 1, 2, 3, 1)
    song = home(client, auth)["day_song"]
    assert (song["friend"]["username"], song["friend_place"]) == ("zoe", 3), "the closest taste"
    mine = album(auth, 1, 4, 1)
    assert home(client, auth)["day_song"]["my_place"] == 2
    hide(client, friends["zoe"], theirs)
    assert home(client, auth)["day_song"]["friend"]["username"] == "max"
    # Too few duels to say anything.
    rate(session_factory, mine, {100 + i: 800 for i in range(1, 7)}, matches=1)
    assert home(client, auth)["day_song"]["my_place"] is None


def test_an_answer_to_reveal_is_not_told_with_the_song(client, auth, friends, album, ranked_by_all):
    ranked_by_all(1, 1)
    mine, zoe = album(auth, 1, 2, 1), friends["zoe"]
    album(zoe, 1, 1)
    assert home(client, auth)["day_song"]["friend"]
    link = client.post(f"{API}/playlists/{mine}/invites", json={"befriends": False}, headers=auth).json()["token"]
    client.post(f"{API}/invites/{link}/start", headers=zoe)
    assert client.get(f"{API}/invites/{link}/comparison", headers=zoe).status_code == 200
    song = home(client, auth)["day_song"]
    assert (song["friend"], song["friend_place"], song["my_place"]) == (None, None, 2)
    who = {"person": my_id(client, zoe)}
    assert client.get(f"{API}/invites/{link}/comparison", params=who, headers=auth).status_code == 200
    assert home(client, auth)["day_song"]["friend"]["username"] == "zoe"


def test_without_any_place_a_song_of_mine_by_its_artist(client, auth, friends, album, ranked_by_all, session_factory):
    ranked_by_all(1, 1)
    by(session_factory, "Air", 1)

    def like() -> tuple:
        song = home(client, auth)["day_song"]
        return song["like_title"], song["like_place"]

    album(auth, 2, 1, 2, 3, 4)
    by(session_factory, "Air", 2, 4)
    assert like() == (None, None), "only my fourth"
    by(session_factory, "Air", 2, 2, 3)
    assert like() == ("Track 202", 2)
    with session_factory() as db:
        db.execute(update(Track).where(Track.track_id == 202).values(title="Track 101 (Live)"))
        db.commit()
    assert like() == ("Track 203", 3), "not the song itself"
    album(friends["max"], 1, 1)
    assert home(client, auth)["day_song"]["friend_place"] == 1
    assert like() == (None, None)


# --- the group ---


def test_the_places_won():
    songs = [Track(track_id=i) for i in (1, 2, 3)]
    order = [songs[2], songs[0], songs[1]]
    before = [(who, a, b, 1) for who in (1, 2) for a, b in ((1, 2), (1, 3), (2, 3)) for _ in range(2)]
    assert places_won(order, songs, before) == {3: 2, 1: -1, 2: -1}
    assert places_won(order, songs, before[:6]) == {}, "one person was no group"
    assert places_won(order, songs, before[:7]) == {}, "the second had hardly played"
    without = [duel for duel in before * 3 if 3 not in duel[1:3]]
    assert places_won(order, songs, without) == {1: -1, 2: 0}, "nothing for a new song"


@pytest.fixture
def played(session_factory):
    """The duels of the last week were played this many days ago."""

    def move(days: int, *playlist_ids: int) -> None:
        with session_factory() as db:
            theirs = Comparison.playlist_id.in_(playlist_ids or select(Comparison.playlist_id))
            moment = datetime.now(UTC) - timedelta(days=days)
            week = datetime.now(UTC) - timedelta(days=7)
            db.execute(update(Comparison).where(theirs, Comparison.created_at > week).values(created_at=moment))
            db.commit()

    return move


@pytest.fixture
def before(client, played):
    """What each of them ranked eight days ago, in the same order."""

    def rank_all(*people, ref=ALBUM) -> list[int]:
        rankings = [rank(client, who, [1, 2, 3, 4, 5, 6], ref=ref) for who in people]
        played(8, *rankings)
        return rankings

    return rank_all


def change(client, who, ref=ALBUM) -> int:
    """Their third song wins places: from two people on, their common ranking follows."""
    return rank(client, who, [3, 1, 2, 4, 5, 6], ref=ref, rounds=6)


@pytest.fixture
def flat(client, auth, deezer, monkeypatch):
    """Lea, Max and Zoe, not friends, in one group."""
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    people = auth, sign_up(client, "max"), sign_up(client, "zoe")
    code = create(client, auth)
    for who in people[1:]:
        join(client, who, code)
    return *people, code


def test_a_group_in_which_people_play(client, flat, before, played):
    lea, max_, zoe, code = flat
    _, theirs = before(lea, max_)
    assert home(client, lea)["group"] is None, "nobody came this week"
    played(1, change(client, lea))
    assert home(client, lea)["group"] is None, "alone"
    change(client, max_)
    group = home(client, lea)["group"]
    assert (group["code"], group["name"], group["nb_people"]) == (code, "Les colocs", 3)
    assert names(group["people"]) == ["lea", "max", "zoe"]
    assert (group["music"]["kind"], group["music"]["title"]) == ("album", "Discovery")
    assert [(t["track"]["track_id"], t["place"], t["moved"]) for t in group["moves"]] == [
        (1, 1, 0),
        (3, 2, 1),
        (2, 3, -1),
    ]
    assert names(group["players"]) == ["max"]

    # Someone who does not play sees those who do, the latest first.
    assert names(home(client, zoe)["group"]["players"]) == ["max", "lea"]
    # Only one of them played lately.
    played(8, theirs)
    assert home(client, lea)["group"] is None and home(client, zoe)["group"] is None


def test_a_group_whose_ranking_stays_the_same_tells_nothing(client, flat, before):
    lea, max_, _, _ = flat
    for who in (lea, max_):
        rank(client, who, [1, 2, 3, 4, 5, 6], ref=LINK)
    assert home(client, lea)["group"] is None, "a new ranking has no places to compare with"
    before(lea, max_)
    for who in (lea, max_):
        rank(client, who, [1, 2, 3, 4, 5, 6])
    assert home(client, lea)["group"] is None


def test_the_moves_worth_telling():
    def told(*moved: int) -> list[tuple[int, int]]:
        songs = [(Track(track_id=i), by) for i, by in enumerate(moved, start=1)]
        return [(place, by) for _, place, by in telling_moves(songs)]

    assert told(0, 0, 0, 0, 0, 1, -1) == [], "two neighbours far from the top"
    assert told(1, -1, 0) == [(1, 1), (2, -1), (3, 0)], "a new first song, and one that stayed to make three"
    assert told(0, 0, 0, 0, 5, -1, -1, -1, -1, -1) == [(5, 5), (6, -1), (7, -1)], (
        "far from the top, but far, with those it passed"
    )
    assert told(3, -1, -1, -1, 4, -2, -2, 0, 6, -5) == [(1, 3), (9, 6), (10, -5)], "three, best first"


def test_of_the_last_music_played_the_one_that_changed_the_most(client, flat, before):
    lea, max_, _, _ = flat
    before(lea, max_)
    before(lea, max_, ref=LINK)
    for who in (lea, max_):
        rank(client, who, [6, 1, 2, 3, 4, 5], rounds=12)
    for who in (lea, max_):
        change(client, who, ref=LINK)
    assert home(client, lea)["group"]["music"]["kind"] == "album"


def test_the_music_that_someone_else_played_last(client, flat, before, played):
    lea, max_, _, _ = flat
    before(lea, max_)
    before(lea, max_, ref=LINK)
    album = [change(client, who) for who in (lea, max_)]
    playlist = [change(client, who, ref=LINK) for who in (lea, max_)]
    played(3, *playlist)
    played(2, album[1])
    assert home(client, lea)["group"]["music"]["kind"] == "album"
    played(4, album[1])  # mine is the latest, which says nothing
    group = home(client, lea)["group"]
    assert (group["music"]["kind"], group["music"]["title"]) == ("playlist", "Road trip")


def test_a_group_about_one_music_tells_nothing_else(client, flat, before):
    lea, max_, zoe, code = flat
    client.post(f"{API}/groups/{code}/leave", headers=zoe)
    mine = import_playlist(client, lea, ref=LINK).json()["playlist"]["playlist_id"]
    other = create(client, lea, "Road", playlist_id=mine)
    join(client, zoe, other)
    before(lea, zoe)
    before(lea, zoe, ref=LINK)
    for who in (lea, zoe):
        change(client, who)
    assert home(client, lea)["group"] is None
    for who in (lea, zoe):
        change(client, who, ref=LINK)
    assert home(client, zoe)["group"]["code"] == other


def test_what_is_hidden_or_blocked_does_not_play(client, flat, before):
    lea, max_, zoe, code = flat
    _, theirs, _ = before(lea, max_, zoe)
    change(client, lea)
    change(client, max_)
    assert home(client, lea)["group"]
    hide(client, max_, theirs)
    assert home(client, lea)["group"] is None
    hide(client, max_, theirs, is_hidden=False)
    assert client.post(f"{API}/blocks", json={"code": code_of("lea")}, headers=max_).status_code < 300
    assert home(client, lea)["group"] is None and home(client, max_)["group"] is None

    change(client, zoe)
    group = home(client, lea)["group"]
    assert names(group["players"]) == ["zoe"] and names(group["people"]) == ["lea", "zoe"]
    client.post(f"{API}/groups/{code}/leave", headers=zoe)
    assert home(client, zoe)["group"] is None


def test_a_guest_has_both(client, flat, before, album, ranked_by_all, deezer):
    lea, _, _, code = flat
    ranked_by_all(1, 1)
    someone = guest(client)
    join(client, someone, code)
    album(someone, 1, 2, 1)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    before(lea, someone)
    for who in (lea, someone):
        change(client, who)
    seen = home(client, someone)
    assert (seen["day_song"]["track"]["track_id"], seen["day_song"]["my_place"]) == (101, 2)
    assert names(seen["group"]["players"]) == ["lea"]
    assert names(home(client, lea)["group"]["players"]) == ["Guest"]


def test_a_full_page_takes_few_statements(client, flat, before, album, ranked_by_all, deezer, session_factory):
    lea, max_, zoe, _ = flat
    for friend in (max_, zoe):
        befriend(client, lea, friend)
    ranked_by_all(1, 1)
    for who in (max_, zoe):
        album(who, 1, 1)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    before(lea, max_, zoe)
    for who in (lea, max_, zoe):
        change(client, who)
    sent = []
    engine = session_factory.kw["bind"]
    event.listen(engine, "before_cursor_execute", lambda _c, _cur, sql, values, *_: sent.append((sql, values)))
    for at_most in (28, 18):  # the first visit of the day, then the others
        sent.clear()
        seen = home(client, lea)
        assert seen["day_song"]["friend"] and seen["group"]
        assert len(sent) <= at_most
        if not POSTGRES_URL:
            assert_no_table_is_read_whole(engine, "/home/today", list(sent))
