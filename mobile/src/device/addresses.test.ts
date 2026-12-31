import { screenAt } from "@/device/addresses";

test.each([
  ["https://choosy.test/i/abc-DEF_12345", "/i/abc-DEF_12345"],
  ["https://choosy.test/i/abc12345/everyone?from=x", "/answers/abc12345"],
  ["/i/abc12345/everyone?person=26", "/reveal/abc12345?person=26"],
  ["choosy://i/abc12345", "/i/abc12345"],
  ["/u/lea-martin-7k2pr4xt", "/person/7k2pr4xt"],
  ["/u/7k2pr4xt/albums", "/person/7k2pr4xt"],
  ["/u/lea-7k2pr4xt/collection", "/person/7k2pr4xt/skins"],
  ["/albums/302127/", "/album/302127"],
  ["/playlists/7/chart", "/ranking/7"],
  ["/playlists/7/duel", "/duel/7"],
  ["/friends/map", "/map"],
  ["/admin/featured", "/admin"],
  ["/admin/music", "/admin/music"],
  ["/admin/reports", "/admin/reports"],
  ["/daily", "/daily"],
  ["/friends/groups", "/groups"],
  ["https://choosy.test/g/abc-DEF_1234", "/g/abc-DEF_1234"],
  ["/groups/abc-DEF_1234", "/group/abc-DEF_1234"],
  ["/groups/abc-DEF_1234/album/302127", "/group/abc-DEF_1234/album/302127"],
  ["/playlists/7/groups/abc-DEF_1234", "/ranking/7"],
  ["choosy://expo-sharing", "/shared"],
  ["exp://127.0.0.1:8081/--/friends/add", "/find"],
  ["exp://127.0.0.1:8081", "/"],
  ["https://choosy.test", "/"],
  ["/?page=Me", "/?page=Me"],
  ["/ranking/7?with=2", "/ranking/7?with=2"],
])("%s opens %s", (address, screen) => {
  expect(screenAt(address)).toBe(screen);
});
