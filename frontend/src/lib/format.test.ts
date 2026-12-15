import { formatPlaylistDuration, formatTrackDuration, plural } from "@/lib/format";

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
