import { allOf, compact, exact, formatDaysAgo, formatPlaylistDuration, formatTrackDuration, namesOf, nth, plural } from "./format";

test("track durations", () => {
  expect(formatTrackDuration(215)).toBe("3:35");
  expect(formatTrackDuration(3725)).toBe("1:02:05");
  expect(formatTrackDuration(0)).toBe("0:00");
});

test("playlist durations", () => {
  expect(formatPlaylistDuration(18468)).toBe("5 h 8 min");
  expect(formatPlaylistDuration(400)).toBe("7 min");
  expect(formatPlaylistDuration(3599)).toBe("1 h 0 min");
  expect(formatPlaylistDuration(99 * 3600 + 59 * 60)).toBe("99 h 59 min");
  expect(formatPlaylistDuration(420_000)).toBe("117 h");
  expect(formatPlaylistDuration(3_600_000)).toBe("1K h");
  expect(formatPlaylistDuration(36_000_000)).toBe("10K h");
});

test("plurals", () => {
  expect(plural(1, "track")).toBe("1 track");
  expect(plural(999, "duel")).toBe("999 duels");
  expect(plural(1234, "duel")).toBe("1.2K duels");
  expect(plural(1234, "duel", "duels", exact)).toBe("1,234 duels");
});

test("large counters stay short, on three figures at most", () => {
  expect(compact(0)).toBe("0");
  expect(compact(999)).toBe("999");
  expect(compact(1_000)).toBe("1K");
  expect(compact(1_234)).toBe("1.2K");
  expect(compact(4_200)).toBe("4.2K");
  expect(compact(9_999)).toBe("10K");
  expect(compact(23_600)).toBe("23.6K");
  expect(compact(99_950)).toBe("100K");
  // Three figures at most: no decimal from 100K on.
  expect(compact(123_456)).toBe("123K");
  expect(compact(460_566)).toBe("461K");
  expect(compact(999_499)).toBe("999K");
  // Never "1000K".
  expect(compact(999_999)).toBe("1M");
  expect(compact(1_000_000)).toBe("1M");
  expect(compact(1_234_567)).toBe("1.2M");
  expect(compact(1_000_000_000)).toBe("1B");
});

test("they are those that a browser would write", () => {
  const written = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1, maximumSignificantDigits: 3, roundingPriority: "lessPrecision" });
  for (let n = 1; n < 1e12; n = Math.ceil(n * 1.013)) expect(compact(n)).toBe(written.format(n));
});

test("days ago", () => {
  const now = new Date(2026, 11, 15, 0, 30);
  const ago = (...date: [number, number, number, number?]) => formatDaysAgo(new Date(...date), now);
  expect(ago(2026, 11, 15)).toBe("today");
  expect(ago(2026, 11, 14, 23)).toBe("yesterday");
  expect(ago(2026, 11, 12)).toBe("3 days ago");
  expect(ago(2026, 11, 1)).toBe("2 weeks ago");
  expect(ago(2026, 7, 15)).toBe("4 months ago");
  expect(ago(2025, 5, 1)).toBe("last year");
  expect(ago(2026, 11, 16)).toBe("today"); // clock of the server slightly ahead
});

test("the names of a few people", () => {
  expect(namesOf(["Ana"])).toBe("Ana");
  expect(namesOf(["Ana", "Ben"])).toBe("Ana and Ben");
  expect(namesOf(["Ana", "Ben", "Cy"])).toBe("Ana and 2 others");
});

test("a place in a ranking", () => expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(nth)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "102nd", "111th"]));

test("those who are counted together", () => {
  expect(allOf(["Ana"], "me")).toBe("Ana and me");
  expect(allOf(["Ana", "Ben"])).toBe("Ana and Ben");
  expect(allOf(["Ana", "Ben", "Cy"], "me")).toBe("Ana, Ben, Cy and me");
  expect(allOf(["Ana", "Ben", "Cy", "Dan", "Eve"], "you")).toBe("Ana, Ben, 3 others and you");
});
