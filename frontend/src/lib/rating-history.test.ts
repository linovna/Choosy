import { closestMoment, closestTrack, curvePath, duelTicks, leaderAt, shownPart, spread, toggleDrawn } from "@/lib/rating-history";

test("a curve starts with the first duel of its track", () => {
  expect(curvePath([null, 800, 900], [0, 5, 11], (rating) => rating / 1000)).toBe("M5 0.2000C7 0.2000 9 0.1000 11 0.1000");
  expect(curvePath([null, null, 800], [0, 5, 11], (rating) => rating / 1000)).toBe("M11 0.2000");
});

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
  const ratings = { 1: [null, 800], 2: [800, 900] };
  expect(closestTrack(ratings, 1, 860, 50)).toBe(2);
  expect(closestTrack(ratings, 1, 860, 30)).toBeNull();
  expect(closestTrack(ratings, 0, 800, 30)).toBe(2);
});

test("the leader of a moment, the best of today when several are level", () => {
  const ratings = { 1: [800, 850], 2: [800, 900], 3: [null, 950] };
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

test("a short history starts with the first curve, a long one once nearly all have started", () => {
  const part = (duels: number[], ratings: Record<string, (number | null)[]>) => shownPart({ duels, dates: duels.map(String), ratings });
  const short = { 1: [700, 710, 720, 730], 2: [null, null, 900, 910] };
  expect(part([5, 7, 10, 17], short)).toMatchObject({ duels: [5, 7, 10, 17], ratings: short, isLong: false });
  // The last one was added to the playlist later.
  const long = { 1: [700, 710, 720, 730], 2: [null, 890, 900, 910], 3: [1, 2, 3, 4], 4: [1, 2, 3, 4], 5: [null, null, null, 800] };
  expect(part([20, 24, 60, 150], long)).toMatchObject({
    duels: [24, 60, 150],
    ratings: { 1: [710, 720, 730], 2: [890, 900, 910], 5: [null, null, 800] },
    isLong: true,
  });
  expect(part([3], { 1: [700] })).toMatchObject({ duels: [3], isLong: false });
});

test("round numbers of duels", () => {
  expect(duelTicks(0, 1)).toEqual([0, 1]);
  expect(duelTicks(0, 14)).toEqual([0, 5, 10]);
  expect(duelTicks(5, 17)).toEqual([5, 10, 15]);
  expect(duelTicks(0, 150)).toEqual([0, 50, 100, 150]);
  expect(duelTicks(0, 50_000)).toEqual([0, 10_000, 20_000, 30_000, 40_000, 50_000]);
});

test("a track keeps its colour; a new one takes a free colour, or that of the oldest", () => {
  const drawn = new Map([[1, 0], [2, 1], [3, 2]]);
  const without = toggleDrawn(drawn, 2, 3);
  expect([...without]).toEqual([[1, 0], [3, 2]]);
  expect(toggleDrawn(without, 4, 3).get(4)).toBe(1);
  expect([...toggleDrawn(drawn, 4, 3)]).toEqual([[2, 1], [3, 2], [4, 0]]);
});
