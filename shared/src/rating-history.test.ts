import type { RankedTrack } from "./api";
import { closestMoment, closestTrack, curvePath, duelTicks, leaderAt, orderAt, spread, toggleDrawn } from "./rating-history";

test("a rounded curve goes through its ratings, and never past them", () => {
  const path = curvePath([500, 800, 800, 600, 400], [0, 3, 6, 9, 12], (rating) => rating / 1000);
  const heights = [...path.matchAll(/ (\d\.\d{4})/g)].map(([, y]) => Number(y));
  expect(Math.min(...heights)).toBe(0.2);
  expect(Math.max(...heights)).toBe(0.6);
  // Nothing moves between two equal ratings.
  expect(path).toContain("C4 0.2000 5 0.2000 6 0.2000");
});

test("what is under the pointer", () => {
  expect(closestMoment([0, 10, 20, 23], 14)).toBe(1);
  expect(closestMoment([0, 10, 20, 23], 99)).toBe(3);
  const ratings = { 1: [700, 800], 2: [800, 900] };
  expect(closestTrack(ratings, 1, 860, 50)).toBe(2);
  expect(closestTrack(ratings, 1, 860, 30)).toBeNull();
  expect(closestTrack(ratings, 0, 800, 30)).toBe(2);
});

test("the leader of a moment, the best of today when several are level", () => {
  const ratings = { 1: [800, 850], 2: [800, 900], 3: [700, 950] };
  expect(leaderAt(ratings, [3, 2, 1], 0)).toBe(2);
  expect(leaderAt(ratings, [3, 2, 1], 1)).toBe(3);
  expect(leaderAt({}, [], 0)).toBeNull();
});

test("titles that would overlap move apart, and stay in the chart", () => {
  expect(spread([0.2, 0.8], 0.1)).toEqual([0.2, 0.8]);
  const [high, low, middle] = spread([1, 0.95, 0.97], 0.1) as [number, number, number];
  expect(high).toBe(1);
  expect(high - middle).toBeCloseTo(0.1);
  expect(middle - low).toBeCloseTo(0.1);
});

test("round numbers of duels", () => {
  expect(duelTicks(1)).toEqual([0, 1]);
  expect(duelTicks(14)).toEqual([0, 5, 10]);
  expect(duelTicks(150)).toEqual([0, 50, 100, 150]);
  expect(duelTicks(50_000)).toEqual([0, 10_000, 20_000, 30_000, 40_000, 50_000]);
});

test("a track keeps its colour; a new one takes a free colour, or that of the oldest", () => {
  const drawn = new Map([[1, 0], [2, 1], [3, 2]]);
  const without = toggleDrawn(drawn, 2, 3);
  expect([...without]).toEqual([[1, 0], [3, 2]]);
  expect(toggleDrawn(without, 4, 3).get(4)).toBe(1);
  expect([...toggleDrawn(drawn, 4, 3)]).toEqual([[2, 1], [3, 2], [4, 0]]);
});

test("the tracks in the order of a moment", () => {
  const tracks = [3, 1, 2, 4, 5].map((position) => ({ position, track: { track_id: position } }) as RankedTrack);
  const ratings = { 1: [800, 700], 2: [800, 900], 3: [800, 900] };
  const ids = (moment: number) => orderAt(tracks, ratings, moment).map((t) => t.position);
  expect(ids(0)).toEqual([1, 2, 3, 4, 5]);
  expect(ids(1)).toEqual([2, 3, 1, 4, 5]);
});
