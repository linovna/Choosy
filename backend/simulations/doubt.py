"""What can be said for sure of a ranking, and in which words?

The real services play whole rankings for listeners whose tastes do not move. Then each way to say the doubt is
compared with the hidden tastes: the margin in points, a range of places, the share of the pairs in the right order.
Two readings of the repeated duels are compared: each one counts in full, or a pair that came back counts for less,
as much less as the person repeats their answers.

    python -m simulations.doubt --runs 100
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from itertools import combinations, product
from unittest.mock import patch

from app.services.matchmaking_service import DuelSession, MatchmakingCandidate, MatchmakingService
from app.services.rating_service import (
    LOGIT,
    SETTINGS,
    Ranking,
    Tally,
    TrackRating,
    Voice,
    are_settled,
    refit,
    refit_pair,
)

# Standard deviation of the hidden ratings.
TASTES = {"close": 150, "ordinary": 300, "marked": 500}
# How wide the noise is (1: as the model assumes), and the share of it that stays the same when a pair comes back.
LISTENERS = {
    "model": (1.0, 0.0),
    "half steady": (1.0, 0.5),
    "steady": (1.0, 1.0),
    "hesitant": (2.0, 0.0),
    "sure": (0.5, 0.0),
}
CHECKS = (2, 5, 10, 20, 40)  # duels per track
STRONG = 400

DRAWS = 400

# Reads every duel as a new proof, as the application first did: no answer moves the repeats away from 0.
IN_FULL = {"repeat": 0.0, "repeat_weight": 1e12}


def places(tracks: list[TrackRating], level: float) -> list[tuple[int, int]]:
    """The places between which each track stands in this share of the rankings that the duels allow."""
    rng, n = random.Random(0), len(tracks)
    seen = [[0] * n for _ in range(n)]
    for _ in range(DRAWS):
        felt = [rng.gauss(t.rating, t.doubt) for t in tracks]
        for place, i in enumerate(sorted(range(n), key=felt.__getitem__, reverse=True)):
            seen[i][place] += 1
    out, cut = [], DRAWS * (1 - level) / 2
    for histogram in seen:
        low = high = 0
        total = 0
        for place, count in enumerate(histogram):
            if total <= cut:
                low = place
            total += count
            if total >= DRAWS - cut:
                high = place
                break
        out.append((low, high))
    return out


def run(job: tuple[int, str, str, str, int]) -> tuple[tuple, list[tuple[int, dict[str, float]]]]:
    with patch.dict(SETTINGS, IN_FULL if job[3] == "every duel counts" else {}):
        return job[:4], play(job)


def play(job: tuple[int, str, str, str, int]) -> list[tuple[int, dict[str, float]]]:
    n, taste, listener, _, seed = job
    rng = random.Random(f"{n} {taste} {listener} {seed}")
    truth = [rng.gauss(0, TASTES[taste]) for _ in range(n)]
    width, steady = LISTENERS[listener]
    kept: dict[tuple[int, int], float] = {}

    def noise() -> float:
        return rng.gauss(0, 1) * math.pi / math.sqrt(3) / LOGIT * width

    voice = Voice(repeat=SETTINGS["repeat"])
    ranking = Ranking({i: TrackRating() for i in range(n)}, {0: voice})
    counts: Counter[tuple[int, int, int]] = Counter()
    played = Counter(dict.fromkeys(range(n), 0))
    met: dict[int, Counter[int]] = defaultdict(Counter)
    session: list[tuple[int, int]] = []
    out = []
    for duel in range(1, CHECKS[-1] * n // 2 + 1):
        if len(session) >= n:
            session = []
        candidates = [MatchmakingCandidate(i, ranking.tracks[i].rating, played[i]) for i in range(n)]
        found = MatchmakingService.select_matchup(candidates, met.__getitem__, rng, DuelSession(session, played))
        assert found
        a, b = sorted(c.track_id for c in found)
        if (a, b) not in kept:
            kept[a, b] = noise()
        felt = truth[a] - truth[b] + math.sqrt(steady) * kept[a, b] + math.sqrt(1 - steady) * noise()
        answer = (1 if felt > 0 else -1) * (2 if abs(felt) > STRONG else 1)
        counts[a, b, answer] += 1
        played.update((a, b))
        met[a][b] += 1
        met[b][a] += 1
        session.append((a, b))
        tallies = [Tally(0, *key, count) for key, count in counts.items()]
        refit_pair(ranking, (a, b), answer, [t for t in tallies if {t.first, t.second} & {a, b}])
        if duel % max(1, n // 2) == 0:
            refit(ranking, tallies)
        if 2 * duel % n == 0 and 2 * duel // n in CHECKS:
            out.append(
                (2 * duel // n, measure([ranking.tracks[i] for i in range(n)], truth) | {"repeat": voice.repeat})
            )
    return out


def measure(tracks: list[TrackRating], truth: list[float]) -> dict[str, float]:
    n = len(tracks)
    mean, real_mean = statistics.fmean(t.rating for t in tracks), statistics.fmean(truth)
    errors = [abs(t.rating - mean - x + real_mean) for t, x in zip(tracks, truth, strict=True)]
    real = [sum(y > x for y in truth) for x in truth]
    result = {
        "points": statistics.fmean(e <= 2 * t.doubt for e, t in zip(errors, tracks, strict=True)),
        "±": 2 * statistics.fmean(t.doubt for t in tracks),
        "error": math.sqrt(statistics.fmean(e * e for e in errors)),
    }
    for level in (0.5, 0.8, 0.9):
        ranges = places(tracks, level)
        name = f"places {level:.0%}"
        result[name] = statistics.fmean(low <= p <= high for p, (low, high) in zip(real, ranges, strict=True))
        result[name + " width"] = statistics.fmean(high - low + 1 for low, high in ranges)
    said = right = told = told_right = 0.0
    for i, j in combinations(range(n), 2):
        a, b = tracks[i], tracks[j]
        ok = (a.rating - b.rating) * (truth[i] - truth[j]) > 0
        said += 0.5 * (1 + math.erf(abs(a.rating - b.rating) / math.hypot(a.doubt, b.doubt) / math.sqrt(2)))
        right += ok
        told += are_settled(a, b)
        told_right += ok and are_settled(a, b)
    pairs = math.comb(n, 2)
    return result | {
        "order said": said / pairs,
        "order": right / pairs,
        "told": told / pairs,
        "told right": told_right / pairs,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--runs", type=int, default=100)
    parser.add_argument("--sizes", type=int, nargs="+", default=[12, 40])
    parser.add_argument("--tastes", nargs="+", default=list(TASTES))
    parser.add_argument("--listeners", nargs="+", default=list(LISTENERS))
    args = parser.parse_args()
    readings = ("every duel counts", "repeats count less")
    kinds = list(product(args.sizes, args.tastes, args.listeners, readings))
    jobs = [(*kind, seed) for kind in kinds for seed in range(args.runs * 12 // max(12, kind[0]))]
    found: dict[tuple, list[dict[str, float]]] = defaultdict(list)
    with ProcessPoolExecutor() as pool:
        for kind, checks in pool.map(run, jobs, chunksize=2):
            for duels, values in checks:
                found[*kind, duels].append(values)
    print(
        "tracks | tastes | listener | reading | duels | points ± error | "
        "places 50/80/90% (width) | order said/real | told, right | repeat"
    )
    for key, rows in found.items():
        m = {name: statistics.fmean(r[name] for r in rows) for name in rows[0]}
        ranges = " ".join(f"{m[f'places {x}']:.0%} ({m[f'places {x} width']:.1f})" for x in ("50%", "80%", "90%"))
        print(
            *key[:4],
            key[4],
            f"{m['points']:.0%} ±{m['±']:.0f} {m['error']:.0f}",
            ranges,
            f"{m['order said']:.0%}/{m['order']:.0%}",
            f"{m['told']:.0%} {m['told right'] / max(m['told'], 1e-9):.1%}",
            f"{m['repeat']:.2f}",
            sep=" | ",
        )


if __name__ == "__main__":
    main()
