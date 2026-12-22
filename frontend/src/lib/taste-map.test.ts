import { expect, test } from "vitest";
import { frame, nearest, peopleOf, readable, spread, alongLine } from "@/lib/taste-map";

test("the map fits the drawing, and a distance is the same both ways", () => {
  const { place } = frame([{ x: -1, y: -0.5 }, { x: 1, y: 0.5 }], 400, 400, 20);
  expect(place({ x: -1, y: 0 }).left).toBeCloseTo(0.05);
  expect(place({ x: 0, y: 0.5 }).top).toBeCloseTo(0.5 - 0.225);
});

test("a name is not written over a face, nor over a name more useful than it", () => {
  const { place } = frame([{ x: -1, y: -1 }, { x: 1, y: 1 }], 1000, 1000, 0);
  const names = [{ name: "Stromae", x: 0, y: 0 }, { name: "Angèle", x: 0.02, y: 0 }, { name: "Nas", x: 0.8, y: 0.8 }, { name: "Damso", x: 0.8, y: 0 }];
  expect(readable(names, [{ x: 0.8, y: 0.8 }], place, 1000, 1000).map((n) => n.name)).toEqual(["Stromae", "Damso"]);
});

test("positions come as ten-thousandths, with the names that may be told", () => {
  const lea = { code: "leacode", username: "lea" };
  expect(peopleOf({ dots: [5000, -2500, 0, 10_000], people: [lea, null] })).toEqual([{ x: 0.5, y: -0.25, person: lea }, { x: 0, y: 1, person: null }]);
});

test("a press finds the closest dot, zoomed or not, and nobody too far", () => {
  const { place } = frame([{ x: -1, y: -1 }, { x: 1, y: 1 }], 100, 100, 0);
  const people = [{ x: 0, y: 0, name: "lea" }, { x: 0.1, y: 0, name: "max" }];
  const press = (x: number, y: number, camera = { zoom: 1, x: 0, y: 0 }) => nearest(people, { x, y }, 8, place, camera, { width: 100, height: 100 })?.name;
  expect([press(51, 50), press(54, 50), press(70, 50)]).toEqual(["lea", "max", undefined]);
  expect(press(120, 100, { zoom: 2, x: 0, y: 0 })).toBeUndefined();
  expect(press(108, 100, { zoom: 2, x: 0, y: 0 })).toBe("max");
});

test("the ends of the line from mainstream to niche have more room than its middle", () => {
  expect([0, 0.01, 0.5, 0.99, 1].map(alongLine)).toEqual([0, 0, 0.5, 1, 1]);
  expect(alongLine(0.97) - alongLine(0.9)).toBeGreaterThan(2 * (alongLine(0.57) - alongLine(0.5)));
});

test("faces on a line stay in order, apart from each other, and on the line", () => {
  const put = (...at: number[]) => spread(at.map((value) => ({ at: value, room: 0.1 }))).map((spot) => Math.round(100 * spot));
  expect(put(0.2, 0.5, 0.9)).toEqual([20, 50, 90]);
  expect(put(0.5, 0.98, 0.99, 1)).toEqual([50, 80, 90, 100]);
  expect(put(0, 0, 0.05)).toEqual([0, 10, 20]);
  expect(put()).toEqual([]);
});
