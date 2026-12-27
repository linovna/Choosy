import type { Contender, RankedTrack } from "./api";
import { formatMark, movesFrom, popularityOf, stakesOf } from "./ranking";

test("a popularity reaches 10 and 0 before everyone agrees", () => {
  expect([0, 0.04, 0.5, 0.75, 0.9, 0.95, 0.96, 1].map((score) => formatMark(popularityOf(score)))).toEqual(["0", "0", "5.0", "7.7", "9.3", "9.9", "10", "10"]);
});

test("how far each track moves from one ranking to another", () => {
  const ranking = (...ids: number[]) => ids.map((id) => ({ track: { track_id: Math.abs(id) }, matches_played: id > 0 ? 5 : 0 }) as RankedTrack);
  const moves = movesFrom(ranking(3, 1, 2, -4, 6), ranking(1, 2, 3, 4, -6));
  expect([...moves]).toEqual([
    [1, { place: 2, up: 1 }],
    [2, { place: 3, up: 1 }],
    [3, { place: 1, up: -2 }],
  ]);
});

test("what is at stake, never which of the two is ahead", () => {
  const rows = [1000, 950, 900, 850, 800, 750, 700, 650].map((elo_rating, i) => ({ track: { track_id: i }, elo_rating, matches_played: 5 }) as RankedTrack);
  const between = (a: number, b: number, placement_progress = 1) => stakesOf({ placement_progress }, rows, { track_a: rows[a] as Contender, track_b: rows[b] as Contender });
  expect(between(1, 0)).toBe("First place at stake");
  expect(between(0, 2)).toBe("Two of your favourites");
  expect(between(0, 5)).toBeNull();
  // Too early: the first places are mostly luck.
  expect(between(0, 1, 0.2)).toBeNull();
});
