import { describe, expect, test } from "vitest";
import type { Playlist, Reason } from "@choosy/shared/api";
import { FIRST_ALBUMS } from "@choosy/shared/first-albums";
import { forYou, MAX_FOR_YOU } from "@choosy/shared/for-you";

const known = (title: string) => FIRST_ALBUMS.find((a) => a.title === title)!;
const mine = (title: string, over: Partial<Playlist> = {}) => {
  const { id, artist } = known(title);
  return { kind: "album", deezer_id: id, title, artist, nb_comparisons: 20, placement_progress: 1, ...over } as Playlist;
};
const ranked = (album_id: number, title: string, artist: string, reason: Reason | null) =>
  ({ album_id, title, artist, reason, picture_med: null, picture_big: null, nb_people: 1, nb_friends: 0 });
const friends: Reason = { kind: "friends", title: null, friends: [], nb_friends: 1 };
const stylesOf = (id: number) => FIRST_ALBUMS.find((a) => a.id === id)?.styles ?? [];

describe("new albums for someone", () => {
  test("in the styles they rank, with the album each one goes with", () => {
    const picks = forYou([mine("Igor"), mine("Illmatic")], [], FIRST_ALBUMS, 1);
    expect(picks).toHaveLength(MAX_FOR_YOU);
    for (const pick of picks) {
      expect(stylesOf(pick.album_id)).toContain("rap");
      expect(["Igor", "Illmatic"]).toContain(pick.reason?.title);
    }
  });

  test("every style has its turn", () => {
    const reasons = forYou([mine("Igor"), mine("AM"), mine("Discovery")], [], FIRST_ALBUMS, 1).map((p) => p.reason?.title);
    for (const title of ["Igor", "AM", "Discovery"]) expect(reasons).toContain(title);
  });

  test("nothing they have, even in another edition on Deezer, and one album per artist", () => {
    const list = [mine("Igor"), mine("GNX", { deezer_id: 1 })];
    for (let day = 0; day < 40; day++) {
      const picks = forYou(list, [], FIRST_ALBUMS, day);
      expect(picks.map((p) => p.title)).not.toContain("Igor");
      expect(picks.map((p) => p.title)).not.toContain("GNX");
      expect(new Set(picks.map((p) => p.artist)).size).toBe(picks.length);
    }
  });

  test("what the server has a reason for comes first, what is only popular comes last", () => {
    const found = [ranked(1, "Friendly", "A", friends), ranked(2, "Popular", "B", null)];
    expect(forYou([mine("Igor")], found, [known("Igor"), known("Illmatic")], 1).map((p) => p.title)).toEqual(["Friendly", "Illmatic", "Popular"]);
  });

  test("the same all day, others the next", () => {
    const titles = (day: number) => forYou([mine("Igor")], [], FIRST_ALBUMS, day).map((p) => p.title).join();
    expect(titles(1)).toBe(titles(1));
    expect(titles(1)).not.toBe(titles(2));
  });

  test("without any known style, only what the server found", () => {
    expect(forYou([mine("Igor", { deezer_id: 1, artist: "Nobody" })], [], FIRST_ALBUMS)).toEqual([]);
  });
});
