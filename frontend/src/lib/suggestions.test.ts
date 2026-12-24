import { describe, expect, test } from "vitest";
import type { Playlist } from "@choosy/shared/api";
import { drawSuggestions } from "@/lib/suggestions";

const list = (playlist_id: number, kind: Playlist["kind"], placement_progress: number) =>
  ({ playlist_id, kind, placement_progress, nb_comparisons: placement_progress * 30 }) as Playlist;
const current = list(1, "album", 0.4);
const draws = (others: (Playlist | undefined)[]) => Array.from({ length: 300 }, () => drawSuggestions(current, others.filter((p) => p !== undefined)));
const ids = (drawn: Playlist[]) => drawn.map((p) => p.playlist_id);

describe("what is suggested at a pause", () => {
  const started = [list(2, "album", 0.2), list(3, "album", 0.8)];
  const untouched = [list(4, "album", 0), list(5, "album", 0)];
  const finished = [list(6, "album", 1), list(7, "playlist", 1)];
  const all = [...started, ...untouched, ...finished];

  test("one to finish, one never started and any other, without repeating one", () => {
    for (const drawn of draws(all)) {
      expect(new Set(ids(drawn)).size).toBe(3);
      expect(drawn.some((p) => started.includes(p))).toBe(true);
      expect(drawn.some((p) => untouched.includes(p))).toBe(true);
    }
    // Everything has its chance, even what is already ranked.
    expect(new Set(draws(all).flatMap(ids)).size).toBe(all.length);
  });

  test("each of them can come at any place", () => {
    const places = draws([started[0], untouched[0], finished[0]]).map((drawn) => ids(drawn).join());
    expect(new Set(places).size).toBe(6);
  });

  test("the same kind comes first for the one to finish and the one never started", () => {
    const others = [started[0], untouched[0], list(8, "playlist", 0.5), list(9, "playlist", 0)];
    for (const drawn of draws(others)) expect(ids(drawn)).toEqual(expect.arrayContaining([2, 4]));
  });

  test("a place that nothing fits goes to any other, as long as there are some", () => {
    for (const drawn of draws([...untouched, list(8, "album", 0)])) expect(drawn).toHaveLength(3);
    expect(drawSuggestions(current, finished.slice(0, 1))).toEqual(finished.slice(0, 1));
    expect(drawSuggestions(undefined, [])).toEqual([]);
  });
});
