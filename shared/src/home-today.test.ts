import type { ArtistSuggestion, DividingDuel, HomeToday, Person, Playlist } from "./api";
import { albumsToShow, campOf, divisionLine, divisionTitle, songToShow, withMe } from "./home-today";

const person = (username: string) => ({ username }) as Person;
const friends = { friends_a: [person("Chloe")], friends_b: [person("Bob"), person("Hugo")], share_a: null } as unknown as DividingDuel;
const everyone = { friends_a: [], friends_b: [], share_a: 0.51 } as unknown as DividingDuel;
const never = () => false;

test("the duel asks, then says who is with me", () => {
  expect([divisionTitle(friends), divisionLine(friends, null)]).toEqual(["Your friends are split", "Which side are you on?"]);
  expect(divisionLine(friends, "A")).toBe("You’re with Chloe");
  expect(divisionLine(friends, "B")).toBe("You’re with Bob and Hugo");
  expect(withMe(friends, "B").map((p) => p.username)).toEqual(["Bob", "Hugo"]);
  expect(divisionLine({ ...friends, friends_a: [] }, "A")).toBe("You’re the only one on this side");
});

test("without friends, it is about everyone", () => {
  expect([divisionTitle(everyone), divisionLine(everyone, null)]).toEqual(["The one that divides us", "Half of us say one, half say the other"]);
  for (const share_a of [0.51, 0.5126]) {
    const duel = { ...everyone, share_a };
    expect([divisionLine(duel, "A"), divisionLine(duel, "B")]).toEqual(["51% agree with you", "49% agree with you"]);
  }
});

test("an answer has a side, unless it takes none", () => {
  expect((["A+", "A", "D", "B", "B+", "S"] as const).map(campOf)).toEqual(["A", "A", null, "B", "B", null]);
});

test("a song that is no longer new goes at once", () => {
  const today = { duel: null, song: { kind: "album", deezer_id: 5 } } as HomeToday;
  const mine = [{ kind: "album", deezer_id: 5 }] as Playlist[];
  expect(songToShow(today, [], never)).toBe(today.song);
  expect(songToShow(today, mine, never)).toBeNull();
  expect(songToShow(today, [], (kind, id) => kind === "album" && id === 5)).toBeNull();
  expect(songToShow(undefined, [], never)).toBeNull();
});

test("the albums of an artist, without mine, when there are enough", () => {
  const more = { artist: "Daft Punk", albums: [1, 2, 3, 4].map((album_id) => ({ album_id })) } as ArtistSuggestion;
  const mine = [{ kind: "album", deezer_id: 1 }] as Playlist[];
  expect(albumsToShow(more, mine, never, 3).map((a) => a.album_id)).toEqual([2, 3, 4]);
  expect(albumsToShow(more, mine, (_, id) => id === 2, 3)).toEqual([]);
  expect(albumsToShow(null, mine, never, 0)).toEqual([]);
});
