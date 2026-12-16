import random
from collections import Counter

import pytest

from app.services.matchmaking_service import DuelSession, MatchmakingService
from app.services.matchmaking_service import MatchmakingCandidate as C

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


def play_until_the_dose_is_done(tracks, duels=(), seed=0):
    """Duels of one session, up to the one that would open a new dose."""
    rng, duels = random.Random(seed), list(duels)
    while True:
        session = DuelSession(duels)
        a, b = select(tracks, rng=rng, session=session)
        if session.is_over_before(a.track_id, b.track_id):
            return duels, (a.track_id, b.track_id)
        duels.append((a.track_id, b.track_id))


@pytest.mark.parametrize("matches_played", [0, 9])
@pytest.mark.parametrize("size", [3, 12, 40])
def test_a_dose_plays_each_track_twice_at_most(size, matches_played):
    tracks = [C(i, 800 + i, matches_played) for i in range(size)]
    for seed in range(20):
        duels, _ = play_until_the_dose_is_done(tracks, seed=seed)
        assert max(Counter(t for duel in duels for t in duel).values()) == 2
        assert len({frozenset(duel) for duel in duels}) == len(duels)
        # Nearly every track had its two duels: the dose does not stop early.
        assert len(duels) >= size - 2


def test_keeping_on_opens_a_whole_new_dose():
    tracks = [C(i, 800, 0) for i in range(12)]
    first, extra = play_until_the_dose_is_done(tracks)
    second, _ = play_until_the_dose_is_done(tracks, [*first, extra])
    assert len(second) >= len(first) + 10
    assert max(Counter(t for duel in second for t in duel).values()) == 4


def test_two_tracks_are_done_after_one_duel():
    tracks = [C(1, 800, 0), C(2, 800, 0)]
    duels, _ = play_until_the_dose_is_done(tracks)
    assert len(duels) == 1


def test_no_track_plays_twice_in_a_row():
    """The newest track has the fewest duels, so it would come back at once."""
    tracks = [C(1, 800, 0), *(C(i, 800, 9) for i in range(2, 8))]
    assert 1 in ids(select(tracks))
    assert 1 not in ids(select(tracks, session=DuelSession([(1, 2)])))
