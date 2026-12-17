import { expect, test } from "vitest";
import { crowding, frame, readable, spotsOf } from "@/lib/taste-map";

test("the map fits the drawing, and a distance is the same both ways", () => {
  const { place } = frame([{ x: -1, y: -0.5 }, { x: 1, y: 0.5 }], 400, 400, 20);
  expect(place({ x: -1, y: 0 }).left).toBeCloseTo(0.05);
  expect(place({ x: 0, y: 0.5 }).top).toBeCloseTo(0.5 - 0.225);
});

test("the busiest place is where most people are", () => {
  const points = [...Array.from({ length: 5 }, () => ({ left: 0.2, top: 0.2 })), { left: 0.9, top: 0.9 }];
  expect(points.map(crowding(points).at)).toEqual([1, 1, 1, 1, 1, expect.closeTo(0.2)]);
});

test("a name is not written over a face, nor over a name more useful than it", () => {
  const { place } = frame([{ x: -1, y: -1 }, { x: 1, y: 1 }], 1000, 1000, 0);
  const names = [{ name: "Stromae", x: 0, y: 0 }, { name: "Angèle", x: 0.02, y: 0 }, { name: "Nas", x: 0.8, y: 0.8 }, { name: "Damso", x: 0.8, y: 0 }];
  expect(readable(names, [{ x: 0.8, y: 0.8 }], place, 1000, 1000).map((n) => n.name)).toEqual(["Stromae", "Damso"]);
});

test("positions come as thousandths", () => {
  expect(spotsOf([500, -250, 0, 1000])).toEqual([{ x: 0.5, y: -0.25 }, { x: 0, y: 1 }]);
});
