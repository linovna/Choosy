import { expect, test } from "vitest";
import { facesOf, historyOf, peopleRank, songsQuery, type Version } from "./versions";

const versions = (...keys: string[]) => keys.map((key) => ({ key }) as Version);
const shown = (...args: Parameters<typeof facesOf>) => {
  const { faces, left } = facesOf(...args);
  return [faces.map((v) => v.key).join(" "), left.map((v) => v.key).join(" ")];
};

test("five places at most, the last one for the list when there are more", () => {
  expect(shown(versions("a", "b", "c", "d"), true)).toEqual(["a b c d", ""]);
  expect(shown(versions("a", "b", "c", "d", "e"), false)).toEqual(["a b c d e", ""]);
  // Inviting would be a sixth.
  expect(shown(versions("a", "b", "c", "d", "e"), true)).toEqual(["a b c d", "e"]);
  expect(shown(versions("a", "b", "c", "d", "e", "f"), false)).toEqual(["a b c d", "e f"]);
});

test("one asked for in the list takes the last face", () => {
  const all = versions("a", "b", "c", "d", "e", "f");
  expect(shown(all, true, "f" as Version["key"])).toEqual(["a b c f", "d e"]);
  expect(shown(all, true, "b" as Version["key"])).toEqual(["a b c d", "e f"]);
});

test("how many people rank it, in words", () => {
  expect(peopleRank(277, "album")).toBe("277 people rank this album");
  expect(peopleRank(12_400, "playlist")).toBe("12.4K people rank this playlist");
});

test("a playlist that nobody ranks has its songs in order, without a place", () => {
  const unranked = { source: { from: "deezer", playlist: 7 }, isUnranked: true } as Version;
  const songs = songsQuery(unranked).select([{ track_id: 9 }, { track_id: 3 }]);
  expect(songs.map((s) => [s.track.track_id, s.position, s.matches_played])).toEqual([[9, 1, 0], [3, 2, 0]]);
  expect(historyOf(unranked)).toBeUndefined();
});
