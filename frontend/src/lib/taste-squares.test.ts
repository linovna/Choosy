import { expect, test } from "vitest";
import { frame } from "@/lib/taste-map";
import { centred, WHOLE } from "@/lib/taste-map-camera";
import { closestOf, dotsShown, squaresIn } from "@/lib/taste-squares";

const LEVELS = 4;
const SIZE = { width: 1000, height: 1000, closest: closestOf(LEVELS) };
const FRAME = frame([{ x: -1, y: -1 }, { x: 1, y: 1 }], 1000, 1000, 0);
const at = (x: number, y: number, zoom: number) => squaresIn(centred(FRAME.place({ x, y }), zoom, SIZE), FRAME, SIZE, LEVELS);

test("from far away, only the sample of everyone is asked for", () => {
  expect(squaresIn(WHOLE, FRAME, SIZE, LEVELS)).toEqual([{ level: 0, column: 0, row: 0 }]);
});

test("closer, the squares that are looked at, and few others", () => {
  for (const [x, y] of [[0.8, 0.8], [-0.3, 0.6], [0.1, -0.9]] as const) {
    const squares = at(x, y, 12);
    for (let level = 0; level < LEVELS; level++)
      expect(squares).toContainEqual({ level, column: Math.floor(((x + 1) / 2) * 2 ** level), row: Math.floor(((y + 1) / 2) * 2 ** level) });
    expect(squares.length).toBeLessThan(16);
  }
});

test("everyone can be seen from the closest view", () => {
  for (const levels of [1, 2, 3, 6]) expect(dotsShown(closestOf(levels), levels - 1)).toBe(1);
});
