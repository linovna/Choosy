import random

import pytest

from app.services.compatibility_service import compare, compare_all, opinions, same_order
from app.services.rating_service import TrackRating


def ranking(ratings: dict[int, float], doubt: float = 40) -> dict[int, TrackRating]:
    return {t: TrackRating(r, doubt) for t, r in sorted(ratings.items(), key=lambda item: -item[1])}


def test_the_score_is_a_chance():
    assert (same_order(-1), same_order(0), same_order(1)) == (0, 0.5, pytest.approx(1))
    assert same_order(0.5) == pytest.approx(2 / 3)


def test_an_opinion_is_a_distance_from_the_ordinary_not_a_place():
    found = opinions(ranking({1: 1500, 2: 820, 3: 810, 4: 800, 5: 790, 6: 780}))
    assert [o.place for o in found.values()] == [1, 2, 3, 4, 5, 6]
    assert found[1].love > 1.5
    assert abs(found[2].love - found[6].love) < 0.2, "five places apart, and nearly the same love"
    assert sum(o.love for o in found.values()) == pytest.approx(0)


def test_a_doubtful_rating_is_a_small_opinion():
    ratings = {i: 100 * i for i in range(8)}
    sure, unsure = opinions(ranking(ratings, 20)), opinions(ranking(ratings, 300))
    assert unsure[7].love < sure[7].love
    assert unsure[7].doubt > sure[7].doubt


def test_the_more_in_common_the_further_from_half():
    same = {i: 100.0 * i for i in range(12)}
    one = compare([("a", ranking(same), ranking(same))])
    five = compare([(key, ranking(same), ranking(same)) for key in "abcde"])
    assert 0.65 < one.score < five.score < 1
    assert (one.is_sure, five.is_sure) == (False, True)
    against = compare([("a", ranking(same), ranking({i: -r for i, r in same.items()}))])
    assert against.score == pytest.approx(1 - one.score)


def test_not_enough_in_common():
    few = ranking({i: 100 * i for i in range(4)})
    assert compare([]) is None
    assert compare([("a", few, few)]) is None
    flat = ranking(dict.fromkeys(range(8), 800))
    assert compare([("a", flat, flat)]) is None, "no opinion at all"


def test_each_list_of_songs():
    mine = {1: 1400, 2: 1300, 3: 400, 4: 300, 5: 850, 6: 800, 7: 750, 8: 800}
    theirs = mine | {2: 300, 3: 1300}
    found = compare([("a", ranking(mine), ranking(theirs))])
    ids = {name: [t.track_id for t in getattr(found, name)] for name in ("loved", "left", "mine_only", "theirs_only")}
    assert ids == {"loved": [1], "left": [4], "mine_only": [2], "theirs_only": [3]}
    assert sorted(t.track_id for t in found.opposed) == [2, 3]
    unsure = compare([("a", ranking(mine, 600), ranking(theirs, 600))])
    assert not (unsure.loved or unsure.left or unsure.opposed), "the doubts could explain it all"


def test_the_rankings_start_from_what_all_of_them_say():
    up, down = {i: 100.0 * i for i in range(12)}, {i: -100.0 * i for i in range(12)}
    found = compare([("x", ranking(up), ranking(down)), *((k, ranking(up), ranking(up)) for k in "abcd")])
    assert [r.key for r in found.rankings][-1] == "x"
    alone = compare([("x", ranking(up), ranking(down))])
    assert found.rankings[-1].score > alone.rankings[0].score


def test_a_track_of_two_rankings_is_told_once_by_the_surest():
    rng = random.Random(1)
    ratings = {i: rng.gauss(800, 300) for i in range(10)}
    found = compare([("a", ranking(ratings, 200), ranking(ratings, 200)), ("b", ranking(ratings), ranking(ratings))])
    assert len(found.tracks) == 10
    assert {t.ranking for t in found.tracks} == {"b"}


def test_all_at_once_says_the_same_as_one_by_one():
    rng = random.Random(5)

    def someone(share: float) -> dict[str, dict[int, TrackRating]]:
        """Ten rankings, some with songs in common, each with part of its songs rated."""
        return {
            key: {
                track: TrackRating(rng.gauss(800, 200), rng.uniform(20, 250))
                for track in rng.sample(range(5 * n, 5 * n + 12), 12)
                if rng.random() < share
            }
            for n, key in enumerate("abcdefghij")
        }

    mine = someone(0.9)
    people = {i: someone(rng.choice((0.2, 0.6, 1))) for i in range(60)} | {"me": mine, "nobody": {}}
    del people[0]["c"]
    found = compare_all(mine, people)
    one_by_one = {
        person: compare((key, mine[key], ratings) for key, ratings in theirs.items())
        for person, theirs in people.items()
    }
    assert found.keys() == {person for person, one in one_by_one.items() if one}
    assert "nobody" not in found and 40 < len(found) < len(people)
    assert any(likeness.loved is None for likeness in found.values())
    for person, likeness in found.items():
        one = one_by_one[person]
        assert likeness.score == pytest.approx(one.score)
        assert likeness.loved == (one.loved[0].track_id if one.loved else None)
        assert (likeness.least, likeness.least_score) == (one.rankings[-1].key, pytest.approx(one.rankings[-1].score))


def test_all_at_once_without_any_opinion():
    flat = ranking(dict.fromkeys(range(8), 800))
    assert compare_all({"a": flat}, {1: {"a": flat}, 2: {"b": flat}}) == {}
    assert compare_all({}, {1: {"a": flat}}) == {}
