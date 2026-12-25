import type { RankedTrack } from "./api";
import { formatMark, movesFrom, popularityOf } from "./ranking";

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
