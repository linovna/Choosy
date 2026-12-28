import type { FeaturedMusic, Pair, Playlist } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import "@/device/connect";
import { outbox } from "@/device/outbox";
import { ready } from "@/widget/ready";
import { apart, rankingFor, shownOf } from "@/widget/shown";

const COVER = "https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg";
const ranking = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "playlist", title: `Ranking ${playlist_id}`, nb_tracks: 10, nb_comparisons: 0, nb_rounds: 0, record_progress: 0, last_duel_at: null, ...over }) as Playlist;
const song = (track_id: number, cover_url: string | null = COVER) => ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", cover_url }, elo_rating: 800, matches_played: 3 }) as Pair["track_a"];
const pair = (a: number, b: number): Pair => ({ track_a: song(a), track_b: song(b) });
const never = () => false;
const week = (id: number, day: string): FeaturedMusic => ({ day, deezer_id: id, title: `Album ${id}`, artist: "Someone", album_id: id, album: `Album ${id}`, cover_url: COVER.replace("abc", `abc${id}`) });

test("the ranking closest to its record, then one to begin; a dose just played waits, unless it is the only one", () => {
  const far = ranking(1, { nb_comparisons: 5, record_progress: 0.2 });
  const near = ranking(2, { nb_comparisons: 20, record_progress: 0.8 });
  const untouched = ranking(3);
  const over = ranking(4, { nb_comparisons: 200, nb_rounds: 20, record_progress: 1 });
  expect(rankingFor([far, near, untouched, over], [], never)).toBe(near);
  expect(rankingFor([far, near, untouched], [], (id) => id === 2)).toBe(far);
  expect(rankingFor([near, untouched], [], (id) => id === 2)).toBe(untouched);
  expect(rankingFor([near], [], (id) => id === 2)).toBe(near);
  expect(rankingFor([over], [], never)).toBeUndefined();
});

test("a duel opens itself, says how far the record is, and each cover is given once", () => {
  const mine = ranking(7, { nb_comparisons: 12, nb_rounds: 5, record_progress: 0.5 });
  const { shown, covers } = shownOf(mine, [pair(12, 31), { track_a: song(4), track_b: song(5, null) }], [mine], []);
  expect(shown.duels.map((duel) => duel.opens)).toEqual(["/duel/7?pair=12-31", "/duel/7?pair=4-5"]);
  expect(shown.goal).toEqual({ title: "Ranking 7", left: 14, unit: "duels", words: "14 duels to platinum", done: 0.5, colour: "#f2b93b" });
  expect(covers.size).toBe(1);
  expect([...covers.keys()][0]).toMatch(/^[\w-]+\.jpg$/);
  expect(shown.duels[1]!.songs[1]!.cover).toBeNull();
  expect(shown.duels[0]!.songs[0]!.artist).toBe("Someone");
  // An album has one artist.
  expect(shownOf({ ...mine, kind: "album" }, [pair(1, 2)], [], []).shown.duels[0]!.songs[0]!.artist).toBeNull();
});

test("all its words are in the language of the app", () => {
  speak("fr", FRENCH);
  const { goal, duels } = shownOf(ranking(7, { nb_comparisons: 12, nb_rounds: 5, record_progress: 0.5 }), [pair(1, 2)], [], []).shown;
  const [first] = shownOf(undefined, [], [], [week(1, "2026-12-21")], new Date(2026, 11, 24)).shown.weeks;
  speak("en");
  expect([goal!.unit, goal!.words]).toEqual(["duels", "14 duels avant le platine"]);
  expect(duels[0]).toMatchObject({ question: "Lequel préfères-tu\u202f?", label: "Lequel préfères-tu\u202f? Song 1, ou Song 2" });
  expect(first).toMatchObject({ heading: "Album de la semaine", action: "Classer" });
});

test("two songs only meet once, whichever is first", () => {
  expect(apart([pair(1, 2), pair(3, 4), pair(2, 1), pair(1, 3)])).toEqual([pair(1, 2), pair(3, 4), pair(1, 3)]);
});

test("a title loses what is in brackets, unless it tells two versions apart", () => {
  const titled = (a: string, b: string) => {
    const [one, other] = [song(1), song(2)];
    return shownOf(ranking(7), [{ track_a: { ...one, track: { ...one.track, title: a } }, track_b: { ...other, track: { ...other.track, title: b } } }], [], []).shown.duels[0]!.songs.map((s) => s.title);
  };
  expect(titled("Stan (feat. Dido)", "(Intro)")).toEqual(["Stan", "(Intro)"]);
  expect(titled("Aerials", "Aerials (Live)")).toEqual(["Aerials", "Aerials (Live)"]);
});

test("without music, the album of each week to come, which changes on Monday", () => {
  const thursday = new Date(2026, 11, 24, 15);
  const weeks = [week(5, "2026-12-14"), week(1, "2026-12-21"), week(2, "2026-12-28"), week(3, "2027-01-04"), week(4, "2027-01-11")];
  const { shown, covers } = shownOf(undefined, [], [], weeks, thursday);
  expect(shown.duels).toEqual([]);
  expect(shown.weeks.map(({ from }) => new Date(from).getDay())).toEqual([1, 1, 1, 1]);
  expect(shown.weeks[0]!.from).toBeLessThanOrEqual(thursday.getTime());
  expect(shown.weeks[1]!.from).toBeGreaterThan(thursday.getTime());
  expect(shown.weeks.map(({ title }) => title)).toEqual(["Album 1", "Album 2", "Album 3", "Album 4"]);
  expect(covers.size).toBe(4);
  expect(shown.weeks[0]!.opens).toBe("/album/1");
  const mine = ranking(9, { kind: "album", deezer_id: 1 });
  expect(shownOf(undefined, [], [mine], weeks, thursday).shown.weeks[0]!.opens).toBe("/ranking/9");
});

test("a duel answered in the app is not shown again, whichever song came first", () => {
  ready.keep(7, [pair(1, 2), pair(3, 4), pair(5, 6)]);
  expect(ready.of(8)).toEqual([]);
  // Not sent yet: nobody is signed in here.
  outbox.add({ to: { playlist_id: 7 }, track_a_id: 4, track_b_id: 3, result: "A" });
  expect(ready.of(7)).toEqual([pair(1, 2), pair(5, 6)]);
  ready.clear();
  expect(ready.of(7)).toEqual([]);
});
