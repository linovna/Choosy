import { dragged, inside, WHOLE } from "@/lib/photo";

const wide = { width: 2000, height: 1000 };

test("the frame stays inside the photo", () => {
  expect(inside(wide, { x: 0, y: 0, zoom: 1 })).toEqual({ x: 0.25, y: 0.5, zoom: 1 });
  expect(inside(wide, { x: 1, y: 1, zoom: 2 })).toEqual({ x: 0.875, y: 0.75, zoom: 2 });
});

test("the photo follows the finger", () => {
  // The whole window to the right: what is seen moves by its own width to the left.
  expect(dragged(wide, WHOLE, 0.1, 0.3)).toEqual({ x: 0.45, y: 0.5, zoom: 1 });
});
