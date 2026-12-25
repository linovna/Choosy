import { expect, test } from "vitest";
import { around, type Ink } from "@/lib/taste-map-pictures";

const WHEEL: Ink[] = [[128, 72, 209], [199, 67, 109], [191, 143, 52], [27, 168, 181]];

test("a wheel gives its own colours, or others between them when there are more regions", () => {
  expect(around(WHEEL, 4)).toEqual(WHEEL);
  expect(around(WHEEL, 2)).toEqual([WHEEL[0], WHEEL[2]]);
  expect(around(WHEEL, 8).filter((_, i) => i % 2 === 0)).toEqual(WHEEL);
  expect(new Set(around(WHEEL, 20).map(String)).size).toBe(20);
});
