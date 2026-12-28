import { expect, test } from "vitest";
import type { FeaturedMusic } from "./api";
import { albumOfTheWeek } from "./weekly-album";

const album = (day: string): FeaturedMusic => ({ day, deezer_id: 1, title: day, artist: "", album_id: 1, album: day, cover_url: null });
const WEEKS = ["2027-03-15", "2027-03-22", "2027-03-29"].map(album);

test("the same album from Monday to Sunday, then the next one, by the clock of the visitor", () => {
  const on = (month: number, day: number, hour = 0, minute = 0) => albumOfTheWeek(WEEKS, new Date(2027, month, day, hour, minute))?.day;
  expect([on(2, 21, 23, 59), on(2, 22)]).toEqual(["2027-03-15", "2027-03-22"]);
  expect(on(2, 28, 23, 59)).toBe("2027-03-22"); // the clocks change that night
  expect(on(2, 29)).toBe("2027-03-29");
});

test("none for a week that the server did not tell", () => {
  expect(albumOfTheWeek(WEEKS, new Date(2027, 3, 5))).toBeUndefined();
  expect(albumOfTheWeek(undefined)).toBeUndefined();
});
