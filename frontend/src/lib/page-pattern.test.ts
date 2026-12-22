import { createRoutes } from "@/app-routes";
import { pagePattern } from "@/lib/page-pattern";

describe("pagePattern", () => {
  it.each([
    ["/", "/"],
    ["/playlists/42", "/playlists/:playlistId"],
    ["/playlists/42/duel", "/playlists/:playlistId/duel"],
    ["/albums?q=lea", "/albums"],
    ["/albums/302127", "/albums/:albumId"],
    ["/u/lea-7k2pr4xt", "/u/:profile"],
    ["/u/lea-7k2pr4xt/albums", "/u/:profile/albums"],
    ["/settings?email=lea@example.com#lea", "/settings"],
    ["/unknown/lea", "/*"],
  ])("%s is counted as %s", (address, pattern) => {
    expect(pagePattern(createRoutes(), `https://choosy.test${address}`)).toBe(`https://choosy.test${pattern}`);
  });
});
