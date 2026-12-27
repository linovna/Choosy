import { expect, test } from "vitest";
import type { FriendActivity, Playlist } from "@choosy/shared/api";
import { homeRows } from "@/lib/home-rows";

const started = [{ playlist_id: 1 }, { playlist_id: 2 }] as Playlist[];
const friends = [{ playlist_id: 9 }] as FriendActivity[];
const never = () => false;

test("three rows at most: what is under way, then the friends, or else an artist", () => {
  expect(homeRows(started, friends, never)).toEqual(["keep", "friends", "new"]);
  expect(homeRows(started, [], never)).toEqual(["keep", "new", "artist"]);
  expect(homeRows([], friends, never)).toEqual(["friends", "new"]);
});

test("once everything under way had its dose, something else comes first", () => {
  expect(homeRows(started, friends, () => true)).toEqual(["friends", "new", "keep"]);
  expect(homeRows(started, friends, (id) => id === 1)).toEqual(["keep", "friends", "new"]);
});
