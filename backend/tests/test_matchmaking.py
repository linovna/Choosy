import random

from app.services.matchmaking_service import MatchmakingCandidate as C
from app.services.matchmaking_service import MatchmakingService

select = MatchmakingService.select_matchup


def ids(pair):
    return {c.track_id for c in pair}


def test_needs_two_tracks():
    assert select([]) is None
    assert select([C(1, 800, 0)]) is None


def test_a_track_never_meets_itself():
    tracks = [C(i, 800, 0) for i in range(5)]
    for seed in range(200):
        assert len(ids(select(tracks, rng=random.Random(seed)))) == 2


def test_fresh_playlist_does_not_follow_playlist_order():
    """Neighbours in the playlist, often one album, used to be paired first every time."""
    tracks = [C(i, 800, 0) for i in range(30)]
    pairs = [select(tracks, rng=random.Random(seed)) for seed in range(300)]
    neighbours = sum(abs(a.track_id - b.track_id) == 1 for a, b in pairs)
    assert neighbours < 60
    assert {i for p in pairs for i in ids(p)} == set(range(30))


def test_same_seed_gives_the_same_pair():
    tracks = [C(i, 800, 0) for i in range(30)]
    assert select(tracks, rng=random.Random(7)) == select(tracks, rng=random.Random(7))


def test_provisional_track_meets_the_closest_settled_track():
    tracks = [C(1, 820, 2), C(2, 820, 3), C(3, 900, 9), C(4, 830, 9)]
    assert ids(select(tracks)) == {1, 4}


def test_settled_tracks_meet_at_the_closest_rating():
    tracks = [C(1, 700, 9), C(2, 900, 9), C(3, 910, 9), C(4, 1200, 9)]
    assert ids(select(tracks)) == {2, 3}


def test_recent_pairs_are_avoided_at_equal_distance():
    tracks = [C(1, 800, 9), C(2, 810, 9), C(3, 820, 9)]
    for seed in range(20):
        assert ids(select(tracks, {(1, 2): 1}, rng=random.Random(seed))) == {2, 3}
