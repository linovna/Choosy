"""The maths of the tastes, without the database."""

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


@pytest.mark.skipif(not taste_map.choosy_native, reason="needs the Rust module")
def test_rust_moves_everyone_as_numpy_does(families, monkeypatch):
    data, space = families
    pull = taste_map.pulls(space.people, data, data.tracks // SONGS)
    start = space.people[:, :2].astype(np.float64)
    # Longer, and the last digits, which differ, would send a few people another way.
    monkeypatch.setattr(taste_map, "STEPS", 15)
    monkeypatch.setattr(taste_map, "EARLY_STEPS", 10)
    moved = taste_map._moved(start, pull)
    assert np.abs(moved - start).max() > 1
    assert taste_map._moved_by_rust(start, pull) == pytest.approx(moved, abs=1e-2)


def test_what_two_people_share_is_weighed_as_in_the_compatibility(families):
    data, space = families
    shared = taste_map._Shared.group(data, data.tracks // SONGS, 2 * PER_FAMILY)
    likeness, weight = shared.between(np.array([0]), np.arange(1, 2 * PER_FAMILY)[None])
    albums = [
        {
            album: dict(zip(data.tracks[of].tolist(), data.love[of].tolist(), strict=True))
            for album in np.unique(data.tracks[data.people == person] // SONGS).tolist()
            if (of := (data.people == person) & (data.tracks // SONGS == album)).any()
        }
        for person in range(2 * PER_FAMILY)
    ]
    for other in (1, 2, PER_FAMILY + 3):
        common = albums[0].keys() & albums[other].keys()
        expected = sum(
            love * albums[other][album][track] for album in common for track, love in albums[0][album].items()
        )
        assert likeness[0, other - 1] == pytest.approx(expected, abs=1e-3)
        assert (weight[0, other - 1] > 0) == bool(common)


def test_the_push_read_on_the_grid_is_the_one_of_everybody():
    spots = np.random.default_rng(0).normal(0, 15, (400, 2))
    gaps = spots[:, None] - spots
    near = 1 / (1 + (gaps**2).sum(2))
    np.fill_diagonal(near, 0)
    exact = (gaps * (near**2)[:, :, None]).sum(1) / near.sum()
    pushed = taste_map._Grid.around(spots).push(spots)
    assert np.linalg.norm(pushed - exact) < 0.15 * np.linalg.norm(exact)


def test_the_newcomer_goes_to_one_group_not_between_two():
    among = taste_model.unit(np.array([[1, 0.1], [1, 0.12], [1, 0.08], [1, -0.1]], np.float32))
    spots = np.array([[0.5, 0.5], [0.52, 0.5], [0.5, 0.52], [-0.8, -0.8]], np.float32)
    place = taste_map.settle(taste_model.unit(np.array([[1, 0]], np.float32)), among, spots)[0]
    assert np.linalg.norm(place - 0.5) < 0.1


def test_the_columns_have_the_size_of_the_vectors():
    assert taste.DIMENSIONS == taste_model.DIMENSIONS
