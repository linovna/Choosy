import { expect, test } from "vitest";
import type { GroupRanked } from "./api";
import { listedOf } from "./group-rankings";

const music = (title: string, artist: string | null, is_ranked: boolean) => ({ title, artist, is_ranked, kind: artist ? "album" : "playlist" }) as GroupRanked;
const RANKINGS = [music("Melodrama", "Lorde", true), music("Été", null, false), music("Discovery", "Daft Punk", false)];
const titles = (shown: Partial<Parameters<typeof listedOf>[1]>) => listedOf(RANKINGS, { order: "shared", kind: null, part: null, ...shown }).map((m) => m.title);

test("the rankings of a group are ordered, and only some are kept", () => {
  expect(titles({})).toEqual(["Melodrama", "Été", "Discovery"]);
  expect(titles({ order: "title" })).toEqual(["Discovery", "Été", "Melodrama"]);
  expect(titles({ order: "artist", kind: "album" })).toEqual(["Discovery", "Melodrama"]);
  expect(titles({ part: "mine" })).toEqual(["Melodrama"]);
  expect(titles({ part: "left", kind: "playlist" })).toEqual(["Été"]);
});
