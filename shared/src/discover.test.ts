import { expect, test } from "vitest";
import type { Album } from "./api";
import { withMore } from "./discover";

const album = (album_id: number): Album => ({ album_id, title: `Album ${album_id}`, artist: "Someone", picture_med: null, picture_big: null, nb_people: 0, nb_friends: 0 });
const ids = (albums: Album[]) => albums.map((a) => a.album_id);

test("another draw adds what is new after the rest, until nothing is", () => {
  const first = withMore({ albums: [album(1), album(2)], isAll: false }, [album(2), album(3)]);
  expect(ids(first.albums)).toEqual([1, 2, 3]);
  expect(first.isAll).toBe(false);
  const second = withMore(first, [album(3), album(1)]);
  expect(ids(second.albums)).toEqual([1, 2, 3]);
  expect(second.isAll).toBe(true);
});
