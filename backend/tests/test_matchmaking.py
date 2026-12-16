import random
from collections import Counter
from functools import partial

import pytest

from app.core.ranking import DUELS_BEFORE_PAUSE
from app.services.matchmaking_service import DuelSession, MatchmakingService
from app.services.matchmaking_service import MatchmakingCandidate as C

# The priorities alone; the surprises have their own tests.
select = partial(MatchmakingService.select_matchup, surprise=0)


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


def play_until_the_dose_is_done(tracks, duels=(), seed=0, before_pause=1000):
    """Duels of one session, up to the next pause. The ratings do not move."""
    rng, duels = random.Random(seed), list(duels)
    while True:
        played = Counter(t for duel in duels for t in duel)
        now = [C(c.track_id, c.elo_rating, c.matches_played + played[c.track_id]) for c in tracks]
        session = DuelSession(duels, {c.track_id: c.matches_played for c in now}, before_pause)
        a, b = MatchmakingService.select_matchup(now, rng=rng, session=session)
        if session.pauses_before(a.track_id, b.track_id):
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


def ranked_playlist(new, settled):
    """A playlist already ranked that just received new tracks, whose ids come first."""
    return [C(i, 800 + i, 0 if i < new else 9) for i in range(new + settled)]


@pytest.mark.parametrize("new", [1, 2, 3])
def test_new_tracks_settle_in_one_dose_but_their_last_duels_wait(new):
    duels, _ = play_until_the_dose_is_done(ranked_playlist(new, settled=100))
    for track in range(new):
        played = [i for i, duel in enumerate(duels) if track in duel]
        assert len(played) == 5
        assert played[3] - played[2] > 5
        assert played[4] - played[3] > 10
        assert not any(played[i + 2] - played[i] == 2 for i in range(3))
    settled = Counter(t for duel in duels for t in duel if t >= new)
    assert max(settled.values()) == 2


def test_going_past_the_dose_does_not_open_another():
    """The dose still ends once the settled tracks had theirs."""
    duels, _ = play_until_the_dose_is_done(ranked_playlist(1, settled=12))
    assert 12 <= len(duels) <= 15
    assert max(Counter(t for duel in duels for t in duel if t >= 1).values()) == 2


def test_a_track_may_play_twice_in_a_row_but_not_three_times():
    matches = {1: 1, **dict.fromkeys(range(2, 8), 9)}
    tracks = [C(i, 800, n) for i, n in matches.items()]
    assert 1 in ids(select(tracks, session=DuelSession([(1, 2)], matches)))
    matches[1] = 2
    tracks[0] = C(1, 800, 2)
    assert 1 not in ids(select(tracks, session=DuelSession([(1, 2), (3, 1)], matches)))


def test_two_tracks_can_go_on_forever():
    tracks = [C(1, 800, 0), C(2, 800, 0)]
    assert ids(select(tracks, session=DuelSession([(1, 2)] * 5))) == {1, 2}


def test_a_half_ranked_playlist_keeps_the_limit():
    """Going past the dose is for tracks added to a stable playlist, not for those that lag behind."""
    for seed in range(20):
        duels, _ = play_until_the_dose_is_done(ranked_playlist(6, settled=10), seed=seed)
        assert max(Counter(t for duel in duels for t in duel).values()) == 2


def test_some_duels_are_a_surprise():
    """The closest pair is always the same: any other one was drawn."""
    tracks = [C(1, 800, 9), C(2, 801, 9), *(C(i, 1000 * i, 9) for i in range(3, 20))]
    rng = random.Random(0)
    surprises = sum(ids(MatchmakingService.select_matchup(tracks, rng=rng)) != {1, 2} for _ in range(1000))
    assert 200 < surprises < 300


def test_a_new_album_repeats_a_track_before_all_have_played():
    """Without surprises, the first six duels of twelve tracks always showed each of them once."""
    repeated = 0
    for seed in range(200):
        duels, _ = play_until_the_dose_is_done([C(i, 800, 0) for i in range(12)], seed=seed)
        repeated += len({t for duel in duels[:6] for t in duel}) < 12
    assert 80 < repeated < 180


def play_until_the_pause(tracks, duels=()):
    return play_until_the_dose_is_done(tracks, duels, before_pause=DUELS_BEFORE_PAUSE)


def test_a_long_playlist_pauses_again_and_again():
    tracks = [C(i, 800, 0) for i in range(100)]
    duels, extra = play_until_the_pause(tracks)
    assert len(duels) == DUELS_BEFORE_PAUSE
    duels, _ = play_until_the_pause(tracks, [*duels, extra])
    assert len(duels) == 2 * DUELS_BEFORE_PAUSE
    # Going on does not reset what was heard: the dose is still the first one.
    assert max(Counter(t for duel in duels for t in duel).values()) == 2


def test_the_count_starts_again_after_any_pause():
    """A 12-track album pauses at the end of its dose, then at the end of the next one, not in between."""
    tracks = [C(i, 800, 0) for i in range(12)]
    first, extra = play_until_the_pause(tracks)
    second, _ = play_until_the_pause(tracks, [*first, extra])
    assert len(first) < 14
    assert len(second) - len(first) > 9


@pytest.mark.parametrize("size", [20, 22, 35])
def test_the_end_of_a_dose_does_not_bring_a_second_pause_at_once(size):
    tracks = [C(i, 800, 0) for i in range(size)]
    duels, extra = play_until_the_pause(tracks)
    for pauses in (2, 3):
        duels, extra = play_until_the_pause(tracks, [*duels, extra])
        assert len(duels) >= pauses * DUELS_BEFORE_PAUSE - 3
