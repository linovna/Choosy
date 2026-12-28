"""The maths of the tastes, without the database."""

import choosy_native
import numpy as np
import pytest

from app.models import taste
from app.services import taste_map, taste_model
from app.services.compatibility_service import opinions
from app.services.rating_service import TrackRating
from app.services.taste_model import Opinions, learn, love_in, place

PER_FAMILY, ALBUMS, SONGS = 120, 8, 10


def two_families(seed: int = 0) -> Opinions:
    """People 0 to 119 love the songs with an even number, the others the odd ones. Each ranks 3 of the 8 albums."""
    rng = np.random.default_rng(seed)
    lines = []
    for person in range(2 * PER_FAMILY):
        for n, album in enumerate(rng.choice(ALBUMS, 3, replace=False)):
            sign = 1 if person < PER_FAMILY else -1
            love = sign * np.where(np.arange(SONGS) % 2 == 0, 1.0, -1.0) + 0.5 * rng.normal(size=SONGS)
            love -= love.mean()
            lines += [(person, album * SONGS + song, 3 * person + n, love[song]) for song in range(SONGS)]
    people, tracks, rankings, love = zip(*lines, strict=True)
    return Opinions(np.array(people), np.array(tracks), np.array(rankings), np.array(love, np.float32))


@pytest.fixture(scope="module")
def families():
    data = two_families()
    return data, learn(data, 2 * PER_FAMILY, ALBUMS * SONGS)


def test_an_opinion_is_the_one_of_the_compatibility():
    lists = [[(900, 50), (850, 80), (700, 40)], [(1000, 20), (990, 300), (500, 10), (400, 60)]]
    flat = [(n, rating, doubt) for n, ranking in enumerate(lists) for rating, doubt in ranking]
    rankings, ratings, doubts = (np.array(column) for column in zip(*flat, strict=True))
    expected = [o.love for r in lists for o in opinions({i: TrackRating(*t) for i, t in enumerate(r)}).values()]
    assert love_in(rankings, ratings, doubts) == pytest.approx(expected, abs=1e-5)


def test_people_without_any_song_in_common_are_close_when_their_tastes_are(families):
    data, space = families
    ranked = [set(data.tracks[data.people == p]) for p in range(2 * PER_FAMILY)]
    close = space.people @ space.people.T
    apart = [(a, b) for a in range(PER_FAMILY) for b in range(2 * PER_FAMILY) if a != b and not ranked[a] & ranked[b]]
    same = [close[a, b] for a, b in apart if b < PER_FAMILY]
    other = [close[a, b] for a, b in apart if b >= PER_FAMILY]
    assert len(same) > 100 and np.percentile(same, 5) > np.percentile(other, 95)


def test_someone_placed_alone_lands_where_learning_put_them(families):
    data, space = families
    for person in (0, 200):
        mine = data.people == person
        alone = place(data.love[mine], space.tracks[data.tracks[mine]], space.overlap, space.shape)
        assert alone @ space.people[person] == pytest.approx(1, abs=1e-3)


def test_a_common_taste_has_more_company(families):
    _, space = families
    crowd = np.concatenate([space.people[:PER_FAMILY], space.people[PER_FAMILY : PER_FAMILY + 20]])
    company = taste_model.company(crowd, crowd, close_from := taste_model.close_from(crowd))
    assert company[:PER_FAMILY].mean() > 2 * company[PER_FAMILY:].mean(), close_from


def test_the_map_keeps_the_families_apart_and_stays_still(families):
    data, space = families
    pull = taste_map.pulls(space.people, data, data.tracks // SONGS)
    spots = taste_map.draw(space.people, pull)
    assert np.abs(spots).max() == pytest.approx(1)
    gaps = np.linalg.norm(spots[:, None] - spots, axis=2)
    np.fill_diagonal(gaps, np.inf)
    nearest = gaps.argmin(1)
    assert ((nearest < PER_FAMILY) == (np.arange(len(spots)) < PER_FAMILY)).mean() > 0.97
    again = taste_map.draw(space.people, pull, spots)
    middles = [np.array([all[:PER_FAMILY].mean(0), all[PER_FAMILY:].mean(0)]) for all in (spots, again)]
    assert np.linalg.norm(middles[0] - middles[1], axis=1).max() < 0.3
    settled = taste_map.settle(space.people[:5], space.people, spots)
    assert np.linalg.norm(settled - spots[:5], axis=1).max() < 0.5


def test_the_neighbours_are_those_of_the_formula(families):
    """What Rust finds, two people after the other, against the same written plainly in tables of everyone."""
    data, space = families
    count = len(space.people)
    love = np.zeros((count, data.tracks.max() + 1))
    love[data.people, data.tracks] = data.love
    by_album = love.reshape(count, -1, SONGS)
    has = (by_album != 0).any(2)
    spread = (by_album**2).sum(2) / np.sqrt(np.maximum((by_album != 0).sum(2) - 1, 1))
    likeness, weight = love @ love.T, (spread * has) @ (spread * has).T
    close = (space.people @ space.people.T).astype(np.float64)
    lines = taste_map._lines(data, data.tracks // SONGS, count)

    pairs = (weight > 0) & ~np.eye(count, dtype=bool)
    x, y, w = close[pairs], likeness[pairs] / weight[pairs], weight[pairs]
    slope = np.clip(np.polyfit(x, y, 1, w=np.sqrt(w))[0], 0.2, 1)
    base = np.average(y, weights=w) - slope * np.average(x, weights=w)
    found = choosy_native.expected_link(space.people @ space.people.T, *lines, 100)
    assert found == pytest.approx((base, slope), abs=1e-4)
    assert choosy_native.expected_link(space.people @ space.people.T, *lines, count**2) is None, "too few pairs"

    settings = {"candidates": 100, "kept": 60, "neighbours": 20, "vector_tracks": taste_map.VECTOR_TRACKS}
    first = 118  # the end of a family, and the start of the other
    others, shares = choosy_native.neighbours(
        space.people[first : first + 5] @ space.people.T, first, *lines, base=base, slope=slope, **settings
    )
    expected = np.clip(base + slope * close, -0.95, 0.95)
    link = (likeness + taste_map.VECTOR_TRACKS * expected) / (weight + taste_map.VECTOR_TRACKS)
    np.fill_diagonal(close, -np.inf)
    for person, theirs, share in zip(range(first, first + 5), others, shares.astype(np.float64), strict=True):
        near = np.argsort(-close[person])[:100]
        # Two people as close as each other may take the last place: which one depends on the processor.
        assert len(set(theirs)) == 60 and set(theirs) <= set(near)
        assert np.sort(link[person, theirs]) == pytest.approx(np.sort(link[person, near])[-60:], abs=1e-6)
        assert share.sum() == pytest.approx(1)
        assert np.exp(-(share * np.log(share)).sum()) == pytest.approx(20, rel=0.01)
        # The attraction is divided by the same each time the link weakens by the same.
        assert np.corrcoef(np.log(share), link[person, theirs])[0, 1] == pytest.approx(1, abs=1e-3)


def test_one_step_is_the_one_of_the_formula(monkeypatch):
    """Of t-SNE, with everyone compared with everyone: what Rust finds with a grid and the links alone."""
    monkeypatch.setattr(taste_map, "STEPS", 1)
    monkeypatch.setattr(taste_map, "EARLY_STEPS", 0)
    rng = np.random.default_rng(0)
    spots = rng.normal(0, 15, (400, 2))
    spots -= spots.mean(0)
    one, other = np.nonzero(np.triu(rng.random((400, 400)) < 0.05, 1))
    one, other = np.concatenate([one, other]), np.concatenate([other, one])
    order = np.argsort(one, kind="stable")
    share = np.full(len(one), 1 / len(one), np.float32)
    gaps = spots[:, None] - spots
    near = 1 / (1 + (gaps**2).sum(2))
    np.fill_diagonal(near, 0)
    linked = np.zeros((400, 400))
    linked[one, other] = share
    # The length of a step, for 400 people who did not move yet.
    length = 4 * 1.2 * 400 / taste_map.EARLY_PULL
    push = length * (gaps * (near**2)[:, :, None]).sum(1) / near.sum()
    attraction = -length * (gaps * (near * linked)[:, :, None]).sum(1)

    alone = taste_map._moved(spots, taste_map.Pull(one[:0], other[:0], share[:0])) - spots
    together = taste_map._moved(spots, taste_map.Pull(one[order], other[order], share)) - spots
    # The grid rounds the places a little. The links are exact.
    assert np.linalg.norm(alone - push) < 0.15 * np.linalg.norm(push)
    assert together - alone == pytest.approx(attraction, abs=1e-6)


def test_links_that_do_not_fit_the_people_are_refused():
    pull = taste_map.Pull(np.array([0, 1]), np.array([1, 2]), np.full(2, 0.5, np.float32))
    with pytest.raises(ValueError, match="do not fit"):
        taste_map._moved(np.zeros((2, 2)), pull)


def test_the_newcomer_goes_to_one_group_not_between_two():
    among = taste_model.unit(np.array([[1, 0.1], [1, 0.12], [1, 0.08], [1, -0.1]], np.float32))
    spots = np.array([[0.5, 0.5], [0.52, 0.5], [0.5, 0.52], [-0.8, -0.8]], np.float32)
    place = taste_map.settle(taste_model.unit(np.array([[1, 0]], np.float32)), among, spots)[0]
    assert np.linalg.norm(place - 0.5) < 0.1


def test_the_columns_have_the_size_of_the_vectors():
    assert taste.DIMENSIONS == taste_model.DIMENSIONS


def test_each_vector_is_the_one_of_the_equations(families):
    data, space = families
    rng = np.random.default_rng(3)
    # From nothing to more than what is read together.
    counts = np.array([3, 0, 8, 19])
    others, love = rng.integers(0, len(space.tracks), counts.sum()), rng.normal(0, 1, counts.sum()).astype(np.float32)
    starts = np.concatenate([[0], np.cumsum(counts)])
    found = taste_model._solve(taste_model._Lines(starts, others, love), space.tracks, space.overlap)
    for line, (start, end) in enumerate(zip(starts, starts[1:], strict=False)):
        known, weight = space.tracks[others[start:end]], taste_model.UNKNOWN_WEIGHT
        left = weight * space.overlap + taste_model.CAUTION * np.eye(32) + (1 - weight) * known.T @ known
        expected = np.linalg.solve(left, (taste_model.KNOWN + love[start:end]) @ known)
        assert found[line] == pytest.approx(expected, abs=1e-4)
    with pytest.raises(ValueError):
        taste_model._solve(taste_model._Lines(starts, others + len(space.tracks), love), space.tracks, space.overlap)
