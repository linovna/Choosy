import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";

test("the same album from Monday to Sunday, then the next one", () => {
  const monday = albumOfTheWeek(new Date(2027, 2, 22));
  expect(albumOfTheWeek(new Date(2027, 2, 28, 23, 59))).toBe(monday); // the clocks change that night
  expect(FIRST_ALBUMS.indexOf(albumOfTheWeek(new Date(2027, 2, 29)))).toBe(FIRST_ALBUMS.indexOf(monday) + 1);
});

test("none comes back before all the others had their week", () => {
  const weeks = FIRST_ALBUMS.map((_, i) => albumOfTheWeek(new Date(2026, 11, 14 + 7 * i)));
  expect(new Set(weeks).size).toBe(FIRST_ALBUMS.length);
  expect(albumOfTheWeek(new Date(2020, 0, 1))).toBeDefined();
});
