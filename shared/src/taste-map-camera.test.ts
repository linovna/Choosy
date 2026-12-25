import { expect, test } from "vitest";
import { centred, moved, nearer, WHOLE, within, zoomed } from "./taste-map-camera";

const SIZE = { width: 800, height: 400, closest: 8 };
const onMap = (screen: number, offset: number, zoom: number) => (screen - offset) / zoom;

test("what is under the pointer stays under it while zooming, on the way too", () => {
  const start = zoomed(WHOLE, 2, { x: 400, y: 200 }, SIZE);
  const end = zoomed(start, 1.5, { x: 300, y: 150 }, SIZE);
  for (const camera of [end, nearer(start, end, 0.4)])
    expect(onMap(300, camera.x, camera.zoom)).toBeCloseTo(onMap(300, start.x, start.zoom));
});

test("the view never leaves the map, nor goes too close", () => {
  expect(moved(WHOLE, 50, -50, SIZE)).toEqual(WHOLE);
  expect(within({ zoom: 2, x: -5000, y: 90 }, SIZE)).toEqual({ zoom: 2, x: -800, y: 0 });
  expect(zoomed(WHOLE, 1000, { x: 0, y: 0 }, SIZE).zoom).toBe(SIZE.closest);
  expect(zoomed(zoomed(WHOLE, 3, { x: 10, y: 10 }, SIZE), 0.01, { x: 700, y: 300 }, SIZE)).toEqual(WHOLE);
});

test("someone found is in the middle, and the move ends", () => {
  let camera = WHOLE;
  const there = centred({ left: 0.5, top: 0.4 }, 4, SIZE);
  expect(0.4 * SIZE.height * there.zoom + there.y).toBeCloseTo(200);
  for (let i = 0; i < 60; i++) camera = nearer(camera, there, 0.2);
  expect(camera).toBe(there);
});

test("on a high screen, the view stays over the land", () => {
  const size = { width: 400, height: 800, closest: 8, land: { left: 0.05, right: 0.95, top: 0.35, bottom: 0.7 } };
  // Pushed far down then far up, the middle of the screen is never further than a fifth of it from the crowd.
  for (const far of [-10_000, 10_000]) {
    const { zoom, y } = moved({ zoom: 4, x: -600, y: -1200 }, 0, far, size);
    const middle = (400 - y) / (zoom * 800);
    expect(middle).toBeGreaterThanOrEqual(0.35 - 0.2 / 4 - 1e-9);
    expect(middle).toBeLessThanOrEqual(0.7 + 0.2 / 4 + 1e-9);
  }
  expect(within({ zoom: 1, x: 30, y: 30 }, size)).toEqual(WHOLE);
});
