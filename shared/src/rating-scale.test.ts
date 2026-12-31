import { ratingScale } from "./rating-scale";

test("the ratings fill the height, in proportion", () => {
  const { place, ticks } = ratingScale([700, 900, 1100]);
  expect([700, 800, 900, 1100].map(place)).toEqual([0, 0.25, 0.5, 1]);
  expect(ticks).toEqual([700, 800, 900, 1000, 1100]);
});

test("close ratings stay close, in the middle", () => {
  const { place } = ratingScale([795, 805]);
  expect(place(805) - place(795)).toBeCloseTo(0.05);
  expect(place(800)).toBeCloseTo(0.5);
  expect(ratingScale([800]).place(800)).toBeCloseTo(0.5);
});

test("thousands of songs along their duels", () => {
  const { place } = ratingScale(Array.from({ length: 600_000 }, (_, i) => 500 + (i % 1001)));
  expect([500, 1500].map(place)).toEqual([0, 1]);
});

test("a few round lines, whatever the spread", () => {
  for (const spread of [0, 130, 333, 750, 1900, 9000]) {
    const { place, ticks } = ratingScale([612.5, 612.5 + spread]);
    expect(ticks.length).toBeGreaterThanOrEqual(1);
    expect(ticks.length).toBeLessThanOrEqual(5);
    for (const tick of ticks) {
      expect(place(tick)).toBeGreaterThanOrEqual(0);
      expect(place(tick)).toBeLessThanOrEqual(1);
    }
  }
});
