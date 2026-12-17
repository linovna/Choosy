import { expect, test } from "vitest";
import { strongestHue } from "@/lib/cover-tint";

const pixels = (...colours: [r: number, g: number, b: number, times: number][]) => colours.flatMap(([r, g, b, times]) => Array.from({ length: times }, () => [r, g, b, 255]).flat());

test("a small vivid part gives its colour to the whole, rather than a dull background", () => {
  const hue = strongestHue(pixels([70, 60, 60, 80], [20, 60, 230, 20]))!;
  expect(hue).toBeGreaterThan(210);
  expect(hue).toBeLessThan(250);
});

test("a cover in black and white has no colour", () => {
  expect(strongestHue(pixels([0, 0, 0, 50], [255, 255, 255, 50]))).toBeUndefined();
  expect(strongestHue(pixels([120, 118, 116, 100]))).toBeUndefined();
});
