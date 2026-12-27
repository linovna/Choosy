import { expect, test } from "vitest";
import type { Playlist } from "./api";
import { MIX_KINDS, musicOf } from "./mix";

const DAY = 24 * 3600_000;
const ranking = (playlist_id: number, days: number | null, progress = 0.5) =>
  ({ playlist_id, nb_tracks: 10, nb_comparisons: days === null ? 0 : 20, placement_progress: days === null ? 0 : progress, nb_rounds: 0, record_progress: days === null ? 0 : progress, last_duel_at: days === null ? null : new Date(-days * DAY).toISOString() }) as Playlist;
const idsOf = (playlists: Playlist[]) => MIX_KINDS.map((kind) => musicOf(kind, playlists, 0).map((p) => p.playlist_id));

test("someone back after a month finds what was left alone", () => {
  expect(idsOf([ranking(1, 31, 0.2), ranking(2, 40, 0.9)])).toEqual([[1, 2], [2, 1], [1, 2], []]);
});

test("one ranking is not a mix", () => {
  expect(idsOf([ranking(1, 1)])).toEqual([[], [], [], []]);
  expect(idsOf([ranking(1, 1), ranking(2, null)])).toEqual([[1, 2], [], [], []]);
});
