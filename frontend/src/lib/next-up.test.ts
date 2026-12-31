import { describe, expect, test } from "vitest";
import type { Playlist } from "@choosy/shared/api";
import { nextUp } from "@choosy/shared/next-up";
import { duelsLeft } from "@choosy/shared/ranking";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const ranking = (playlist_id: number, over: Partial<Playlist>) =>
  ({ playlist_id, nb_tracks: 12, nb_comparisons: 10, placement_progress: 0.4, nb_rounds: 0, record_progress: over.placement_progress ?? 0.4, last_duel_at: daysAgo(1), ...over }) as Playlist;
const started = (playlists: Playlist[], resting: number[] = []) => nextUp(playlists, [], (id) => resting.includes(id), NOW).started.map((p) => p.playlist_id);

describe("what to do next", () => {
  test("first those a few duels away from a record, then one played lately, then one that only has a better record to earn", () => {
    const gold = ranking(1, { placement_progress: 1, nb_rounds: 6, record_progress: 0.2 });
    const nearlyPlatinum = ranking(5, { placement_progress: 1, nb_rounds: 9, record_progress: 0.8 });
    const forgotten = ranking(2, { last_duel_at: daysAgo(90) });
    const recent = ranking(3, {});
    const close = ranking(4, { placement_progress: 0.9 });
    expect(started([gold, forgotten, recent, close, nearlyPlatinum])).toEqual([4, 5, 3, 2, 1]);
  });

  test("one that just had its dose waits behind the others", () => {
    expect(started([ranking(1, { placement_progress: 0.9 }), ranking(2, {})], [1])).toEqual([2, 1]);
  });

  test("neither one with the last record, nor one that cannot be ranked", () => {
    expect(started([ranking(1, { placement_progress: 1, nb_rounds: 20, record_progress: 1 }), ranking(2, { nb_tracks: 1 })])).toEqual([]);
  });

  test("the untouched ones follow the server, then the latest import", () => {
    const untouched = [1, 2, 3, 4].map((id) => ranking(id, { nb_comparisons: 0, placement_progress: 0, last_duel_at: null }));
    const order = nextUp(untouched, [{ playlist_id: 2, reason: null }], () => false, NOW).untouched;
    expect(order.map((p) => p.playlist_id)).toEqual([2, 4, 3, 1]);
  });
});

test("how many duels are left counts each one for two tracks, except the last ones", () => {
  expect(duelsLeft({ nb_tracks: 12, nb_rounds: 0, record_progress: 0 })).toBe(32);
  expect(duelsLeft({ nb_tracks: 12, nb_rounds: 4, record_progress: 0.99 })).toBe(1);
  // One song that lacks four duels takes four, not two.
  expect(duelsLeft({ nb_tracks: 12, nb_rounds: 1, record_progress: 56 / 60 })).toBe(4);
  expect(duelsLeft({ nb_tracks: 12, nb_rounds: 5, record_progress: 0 })).toBe(32);
  expect(duelsLeft({ nb_tracks: 12, nb_rounds: 20, record_progress: 1 })).toBe(0);
});


test("what is archived is neither to go on with nor to start", () => {
  const away = [ranking(1, { is_archived: true }), ranking(2, { is_archived: true, nb_comparisons: 0 })];
  const { started, untouched } = nextUp([...away, ranking(3, {})], [{ playlist_id: 2, reason: null }], () => false, NOW);
  expect([...started, ...untouched].map((p) => p.playlist_id)).toEqual([3]);
});
