import { expect, test } from "vitest";
import type { Spot } from "@/lib/taste-map";
import { cellOf, GRID, outline, placesOf, terrain, toCell } from "@/lib/taste-terrain";

/** People around a place, always the same ones. */
const crowd = (x: number, y: number, people: number, width = 0.12): Spot[] =>
  Array.from({ length: people }, (_, i) => {
    const [far, turn] = [width * Math.sqrt((i + 0.5) / people), 2.4 * i];
    return { x: x + far * Math.cos(turn), y: y + far * Math.sin(turn) };
  });
/** As the server sends it: how many people are in each cell. */
function counted(spots: Spot[]): number[] {
  const people = new Map<number, number>();
  for (const spot of spots) people.set(cellOf(spot), (people.get(cellOf(spot)) ?? 0) + 1);
  return [...people].flat();
}
const TWO = [...crowd(-0.5, 0, 200), ...crowd(0.5, 0.1, 100)];

test("each crowd is a region, the largest first", () => {
  const { region, colours } = terrain(counted(TWO));
  expect(colours).toHaveLength(2);
  expect(TWO.map((spot) => region[cellOf(spot)])).toEqual(TWO.map((_, i) => (i < 200 ? 0 : 1)));
});

test("a few people on their own do not make a region of the crowd next to them", () => {
  const all = [...crowd(-0.5, 0, 400, 0.2), ...crowd(-0.15, 0, 5, 0.02)];
  expect(terrain(counted(all)).colours).toHaveLength(1);
});

test("each region has a colour of its own", () => {
  const around = Array.from({ length: 7 }, (_, i) => crowd(0.6 * Math.cos(i * 0.9), 0.6 * Math.sin(i * 0.9), 80 + i));
  const { colours } = terrain(counted([...crowd(0, 0, 150), ...around.flat()]));
  expect(colours.length).toBeGreaterThan(4);
  expect(new Set(colours).size).toBe(colours.length);
});

test("a line of equal height closes around each crowd", () => {
  const loops = outline(terrain(counted(TWO)).height, 0.3);
  expect(loops).toHaveLength(2);
  for (const loop of loops) {
    const [first, last] = [loop[0]!, loop.at(-1)!];
    expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeLessThan(1.5);
  }
  const middles = loops.map((loop) => loop.reduce((sum, p) => sum + p.x, 0) / loop.length).sort((a, b) => a - b);
  expect(middles[0]).toBeCloseTo(toCell(-0.5), 0);
  expect(middles[1]).toBeCloseTo(toCell(0.5), 0);
  expect(GRID).toBeGreaterThan(middles[1]!);
});

test("a cell is back where its people are", () => {
  const spots = placesOf(counted(TWO));
  for (const { x, y } of TWO) expect(spots.some((spot) => Math.abs(spot.x - x) < 0.008 && Math.abs(spot.y - y) < 0.008)).toBe(true);
});
