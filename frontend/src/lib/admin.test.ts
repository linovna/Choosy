import { daysNamed, scaleOf } from "@/lib/admin";

test("the scale holds every figure, in whole steps", () => {
  expect(scaleOf(37)).toEqual([0, 10, 20, 30, 40]);
  expect(scaleOf(3)).toEqual([0, 1, 2, 3]);
  expect(scaleOf(0)).toEqual([0, 1]);
  for (const max of [1, 7, 9, 41, 99, 100, 101, 4212, 87_000]) {
    const scale = scaleOf(max);
    expect(scale.at(-1)).toBeGreaterThanOrEqual(max);
    expect(scale.length).toBeLessThanOrEqual(6);
  }
});

test("the last day is always named", () => {
  expect(daysNamed(7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(daysNamed(30)).toEqual([1, 8, 15, 22, 29]);
  expect(daysNamed(90).at(-1)).toBe(89);
});
