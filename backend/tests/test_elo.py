import pytest

from app.services.elo_service import EloService, EloUpdateInput, elo_adjustment


def update(rating_a=800.0, rating_b=800.0, played_a=10, played_b=10, result="A"):
    return EloService.update_ratings(EloUpdateInput(rating_a, rating_b, played_a, played_b, result))


def test_equal_ratings_move_by_half_the_k_factor():
    res = update()
    assert (res.rating_a_after, res.rating_b_after) == (816, 784)


def test_draw_between_equals_changes_nothing():
    res = update(result="D")
    assert (res.rating_a_after, res.rating_b_after) == (800, 800)


def test_draw_pulls_unequal_ratings_together():
    res = update(1000, 800, result="D")
    assert res.rating_a_after < 1000
    assert res.rating_b_after > 800


def test_an_upset_moves_ratings_more_than_an_expected_win():
    expected = update(1000, 800, result="A").rating_a_after - 1000
    upset = update(1000, 800, result="B").rating_b_after - 800
    assert upset > expected > 0


@pytest.mark.parametrize("result", ["A", "B", "D"])
def test_points_are_conserved_between_settled_tracks(result):
    res = update(950, 720, result=result)
    assert res.rating_a_after + res.rating_b_after == pytest.approx(950 + 720)


def test_placement_doubles_the_k_factor_until_the_fifth_match():
    assert update(played_a=4).rating_a_after == 832
    assert update(played_a=5).rating_a_after == 816


def test_each_track_keeps_its_own_k_factor():
    res = update(played_a=0, played_b=10)
    assert (res.rating_a_after, res.rating_b_after) == (832, 784)


def test_invalid_score_is_rejected():
    with pytest.raises(ValueError):
        elo_adjustment(800, 800, 0.7)
