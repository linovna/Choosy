"""What the application really gives: its own services, played by simulated listeners.

The other simulations compare candidates; this one runs the code in use, dose and surprises included.

    DATABASE_URL=sqlite:// python -m simulations.application
"""

from __future__ import annotations

import argparse
import os
import random
import statistics
from collections import Counter
from collections.abc import Sequence
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from app.core.ranking import SURPRISE_CHANCE
from app.services.matchmaking_service import DuelSession, MatchmakingCandidate, MatchmakingService, to_rest
from app.services.rating_service import Ranking, Tally, TrackRating, are_settled, keep_direction, refit, refit_pair
from simulations.regimes import Listener, measures, tastes


class Application:
    """One playlist. ``dosed``: the person comes back after each pause, and some duels are a surprise."""

    def __init__(
        self,
        size: int,
        rng: random.Random,
        dosed: bool = True,
    ) -> None:
        self.ranking = Ranking({t: TrackRating() for t in range(size)})
        self.rng, self.dosed = rng, dosed
        self.played = [0] * size
        self.tallies: Counter[tuple[int, int, int, int]] = Counter()
        self.meetings: Counter[frozenset[int]] = Counter()
        self.session: list[tuple[int, int]] = []
        self.since_refit = 0

    def choose(self, waiting: Sequence[tuple[int, int]] = ()) -> tuple[int, int]:
        """``waiting``: duels chosen before this one and not answered yet."""
        ahead = Counter(t for pair in waiting for t in pair)
        played = {t: n + ahead[t] for t, n in enumerate(self.played)}
        tracks = [MatchmakingCandidate(t, r.rating, played[t]) for t, r in self.ranking.tracks.items()]
        while True:
            session = DuelSession([*self.session, *waiting], played) if self.dosed else None
            pair = MatchmakingService.select_matchup(
                tracks,
                lambda t: {o: self.meetings[frozenset((t, o))] for o in self.ranking.tracks},
                self.rng,
                session,
                to_rest((), waiting, len(tracks)),
                surprise=SURPRISE_CHANCE if self.dosed else 0,
            )
            a, b = (c.track_id for c in pair)  # type: ignore[union-attr]
            if session is None or not session.pauses_before(a, b):
                return a, b
            self.session = []

    @property
    def shared(self) -> bool:
        return len({voice for voice, *_ in self.tallies}) > 1

    def learn(self, a: int, b: int, answer: int, voice: int = 0) -> None:
        self.tallies[voice, a, b, answer] += 1
        self.meetings[frozenset((a, b))] += 1
        self.session.append((a, b))
        self.played[a] += 1
        self.played[b] += 1
        self.since_refit += 1
        tallies = [Tally(*key, count) for key, count in self.tallies.items()]
        before = [self.ranking.tracks[t].rating for t in (a, b)]
        if self.shared:
            refit(self.ranking, tallies)
            keep_direction(self.ranking, (a, b), answer, before)
            return
        refit_pair(self.ranking, (a, b), answer, [t for t in tallies if {a, b} & {t.first, t.second}])
        if 2 * self.since_refit >= len(self.played):
            refit(self.ranking, tallies)
            self.since_refit = 0


def follow(
    seed: int, size: int = 50, shape: str = "narrow", duels: int = 20, dosed: bool = True, **habits: float | str
) -> dict[str, list[float]]:
    """Every measure, after 1 to ``duels`` duels per track."""
    hidden = tastes(size, shape, random.Random(f"hidden-{seed}"))
    judge = Listener(hidden, random.Random(f"listener-{seed}"), **habits)  # type: ignore[arg-type]
    app = Application(size, random.Random(f"matchmaking-{seed}"), dosed)
    run: dict[str, list[float]] = {}
    for answers in range(1, duels * size // 2 + 1):
        a, b = app.choose()
        app.learn(a, b, judge.answer(a, b, True))
        if answers % (size // 2) == 0:
            tracks = list(app.ranking.tracks.values())
            by_rating = sorted(tracks, key=lambda t: -t.rating)
            found = measures([t.rating for t in tracks], hidden) | {
                "unsettled": statistics.fmean(
                    not are_settled(x, y) for x, y in zip(by_rating, by_rating[1:], strict=False)
                ),
                "strong gap": app.ranking.voices[0].strong_gap,
            }
            for key, value in found.items():
                run.setdefault(key, []).append(value)
    return run


def mean(pool: ProcessPoolExecutor, seeds: int, **setting) -> dict[str, list[float]]:
    runs = list(pool.map(partial(follow, **setting), range(seeds)))
    return {key: [statistics.fmean(step) for step in zip(*(r[key] for r in runs), strict=True)] for key in runs[0]}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--playlists", type=int, default=100)
    parser.add_argument("--sizes", type=int, nargs="+", default=[12, 50])
    args = parser.parse_args()
    print("| Tracks | Tastes | Dose and surprises | Order at 2 / 10 / 20 | Distance | Neighbours not settled at 20 |")
    print("| --- | --- | --- | --- | --- | --- |")
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        for size in args.sizes:
            for shape in ("narrow", "wide"):
                for dosed in (False, True):
                    run = mean(pool, args.playlists, size=size, shape=shape, dosed=dosed)
                    order = " / ".join(f"{100 * run['order'][n - 1]:.1f}" for n in (2, 10, 20))
                    points = " / ".join(f"{run['points'][n - 1]:.0f}" for n in (2, 10, 20))
                    print(
                        f"| {size} | {shape} | {'yes' if dosed else 'no'} | {order}% | {points} "
                        f"| {run['unsettled'][-1]:.0%} |",
                        flush=True,
                    )


if __name__ == "__main__":
    main()
