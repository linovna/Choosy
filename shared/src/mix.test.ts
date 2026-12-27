import { expect, test } from "vitest";
import type { MixSummary, Playlist } from "./api";
import { offersOf } from "./mix";

const rankings = [1, 2, 3].map((playlist_id) => ({ playlist_id }) as Playlist);
const idsOf = (mixes: MixSummary[], playlists: Playlist[]) => offersOf(mixes, playlists).map(({ kind, music }) => [kind, ...music.map((p) => p.playlist_id)]);

test("a mix shows its rankings in the order of the server", () => {
  const mixes: MixSummary[] = [{ kind: "classic", playlist_ids: [3, 1, 2] }, { kind: "new", playlist_ids: [2, 3] }];
  expect(idsOf(mixes, rankings)).toEqual([["classic", 3, 1, 2], ["new", 2, 3]]);
  // One was just deleted: what is left is no longer a mix.
  expect(idsOf(mixes, rankings.slice(0, 2))).toEqual([["classic", 1, 2]]);
  expect(idsOf(mixes, [])).toEqual([]);
});
