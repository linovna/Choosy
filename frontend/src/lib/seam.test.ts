import { SONGS } from "@/lib/sample-duels";
import { fade, placePicture, step } from "@/lib/seam";

const SCREENS = [
  [1024, 704],
  [1280, 950],
  [390, 290],
  [374, 226],
] as const;

test.each(SCREENS)("a picture always covers its part of a space of %i by %i", (width, height) => {
  for (const { framing = {}, title } of SONGS) {
    if (framing.whole) continue;
    for (let part = 0; part <= 1; part += 0.01) {
      const { size, left, top } = placePicture(framing, part, width, height);
      const edge = Math.min(1, part) * width;
      expect(left, title).toBeLessThanOrEqual(0.001);
      expect(top, title).toBeLessThanOrEqual(0.001);
      expect(left + size, title).toBeGreaterThanOrEqual(edge - 0.001);
      expect(top + size, title).toBeGreaterThanOrEqual(height - 0.001);
    }
  }
});

test("a cover never looks blown up, however wide its part", () => {
  const normal = placePicture({}, 0.5, 1024, 704).size;
  expect(placePicture({}, 0.65, 1024, 704).size / normal).toBeLessThan(1.07);
});

test("nothing is darkened while both covers are equal, nor on the one that wins", () => {
  expect(fade(0.5, 0.5)).toEqual({ shade: 0, words: 1 });
  expect(fade(0.8, 0.8)).toEqual({ shade: 0, words: 1 });
  expect(fade(0.4, 0.4).shade).toBeGreaterThan(0.2);
  expect(fade(0.2, 0.2).words).toBe(0);
});

test("a spring reaches its target, whatever the pace of the screen", () => {
  for (const pace of [1 / 30, 1 / 60, 1 / 144]) {
    let at = { x: 0.5, v: 0 };
    for (let time = 0; time < 2; time += pace) at = step(at, 1, { speed: 13, damping: 1 }, pace);
    expect(at.x).toBeCloseTo(1, 3);
  }
});
