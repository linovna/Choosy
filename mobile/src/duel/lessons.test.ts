import { lessons } from "@/duel/lessons";

test("what is chosen on Home confirms nothing: two answers over the whole screen are still to come", () => {
  for (const id of [1, 2, 3, 4]) lessons.chose(id, false);
  expect(lessons.hasRoom()).toBe(false);
  lessons.chose(5, true);
  expect(lessons.hasRoom()).toBe(false);
  lessons.chose(6, true);
  expect(lessons.hasRoom()).toBe(true);
});
