import { opensOn } from "@/music/deezer-opens";

test("a profile opens on its playlists, unless there are few of them and more albums", () => {
  expect(opensOn(200, 4)).toBe("playlists");
  expect(opensOn(12, 3)).toBe("albums");
  expect(opensOn(2, 3)).toBe("playlists");
  expect(opensOn(3, 3)).toBe("playlists");
  expect(opensOn(12, 3, true)).toBe("playlists");
  expect(opensOn(1, 0)).toBe("albums");
  expect(opensOn(0, 0)).toBe("playlists");
});
