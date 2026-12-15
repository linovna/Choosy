import { formatDaysAgo, formatPlaylistDuration, formatTrackDuration, plural } from "@/lib/format";

test("track durations", () => {
  expect(formatTrackDuration(215)).toBe("3:35");
  expect(formatTrackDuration(3725)).toBe("1:02:05");
  expect(formatTrackDuration(0)).toBe("0:00");
});

test("playlist durations", () => {
  expect(formatPlaylistDuration(18468)).toBe("5 h 8 min");
  expect(formatPlaylistDuration(400)).toBe("7 min");
  expect(formatPlaylistDuration(3599)).toBe("1 h 0 min");
});

test("plurals", () => {
  expect(plural(1, "track")).toBe("1 track");
  expect(plural(1200, "duel")).toBe("1,200 duels");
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
