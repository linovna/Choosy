"""The way from one record to the next, where every duel counts."""

import pytest

from app.core.ranking import record_progress


@pytest.mark.parametrize(
    ("duels", "progress"),
    [
        ([], 0),
        ([0, 0], 0),
        ([5, 0], 0.5),
        ([9, 4], 0.9),
        ([5, 5], 0),
        ([6, 5], 0.1),
        ([12, 5], 0.5),
        ([10, 10], 0),
        ([20, 15], 0.75),
        ([31, 20], 1),
    ],
)
def test_each_duel_counts_up_to_what_the_next_record_asks(duels, progress):
    assert record_progress(duels) == pytest.approx(progress)
