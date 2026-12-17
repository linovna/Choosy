"""How long does PostgreSQL take to find the closest people, and does its index miss any? On made-up vectors.

DATABASE_URL=postgresql+psycopg://… python -m simulations.vector_index

In a table of its own, deleted at the end.
"""

from __future__ import annotations

import argparse
import os
import statistics
import time

import numpy as np
import psycopg

from app.services.taste_model import DIMENSIONS, unit

TABLE = "simulated_taste"


def made_up(nb_people: int) -> np.ndarray:
    """Families of tastes of unequal sizes, as a real population would have: spread evenly, vectors are far harder."""
    rng = np.random.default_rng(0)
    centres = rng.normal(size=(200, DIMENSIONS))
    share = 1 / np.arange(1, 201)
    family = rng.choice(200, nb_people, p=share / share.sum())
    return unit(centres[family] + 0.8 * rng.normal(size=(nb_people, DIMENSIONS))).astype(np.float32)


def nearest(db: psycopg.Connection, vector: str, limit: int) -> tuple[set[int], float]:
    started = time.perf_counter()
    rows = db.execute(f"SELECT id FROM {TABLE} ORDER BY taste <#> %s::vector LIMIT %s", (vector, limit)).fetchall()
    return {row[0] for row in rows}, 1000 * (time.perf_counter() - started)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--people", type=int, nargs="+", default=[10_000, 100_000, 1_000_000])
    parser.add_argument("--limit", type=int, default=60)
    parser.add_argument("--probes", type=int, default=100)
    args = parser.parse_args()
    url = os.environ["DATABASE_URL"].replace("postgresql+psycopg", "postgresql")
    print("| People | Everyone read, ms | Index, ms | Found by the index | Index built in, s | Index, MB |")
    print("| --- | --- | --- | --- | --- | --- |")
    with psycopg.connect(url, autocommit=True) as db:
        db.execute("CREATE EXTENSION IF NOT EXISTS vector")
        for nb_people in args.people:
            vectors = made_up(nb_people)
            db.execute(f"DROP TABLE IF EXISTS {TABLE}")
            db.execute(f"CREATE UNLOGGED TABLE {TABLE} (id int PRIMARY KEY, taste vector({DIMENSIONS}))")
            with db.cursor().copy(f"COPY {TABLE} FROM STDIN") as copy:
                for i, vector in enumerate(vectors.tolist()):
                    copy.write_row((i, str(vector)))
            db.execute(f"VACUUM ANALYZE {TABLE}")
            probes = [str(vectors[i].tolist()) for i in range(0, nb_people, nb_people // args.probes)][: args.probes]
            exact = [nearest(db, p, args.limit) for p in probes]
            started = time.perf_counter()
            db.execute(f"CREATE INDEX {TABLE}_taste ON {TABLE} USING hnsw (taste vector_ip_ops)")
            built = time.perf_counter() - started
            db.execute(f"SET hnsw.ef_search = {2 * args.limit}")
            quick = [nearest(db, p, args.limit) for p in probes]
            quick = [nearest(db, p, args.limit) for p in probes]
            size = db.execute(f"SELECT pg_relation_size('{TABLE}_taste')").fetchone()[0] / 2**20
            recall = statistics.fmean(len(a & b) / args.limit for (a, _), (b, _) in zip(exact, quick, strict=True))
            times = [statistics.median(t for _, t in run) for run in (exact, quick)]
            print(
                f"| {nb_people:,} | {times[0]:.1f} | {times[1]:.1f} | {100 * recall:.1f}% | {built:.0f} | {size:.0f} |",
                flush=True,
            )
        db.execute(f"DROP TABLE {TABLE}")


if __name__ == "__main__":
    main()
