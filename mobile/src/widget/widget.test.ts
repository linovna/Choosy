import type { FeaturedMusic, Final, Pair, Playlist, Suggestions } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import "@/device/connect";
import { outbox } from "@/device/outbox";
import { ready } from "@/widget/ready";
import { apart, rankingFor, shownOf, type Known } from "@/widget/shown";

const COVER = "https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg";
const ranking = (playlist_id: number, over: Partial<Playlist> = {}) =>
  ({ playlist_id, deezer_id: playlist_id, kind: "playlist", title: `Ranking ${playlist_id}`, nb_tracks: 10, nb_comparisons: 0, nb_rounds: 0, record_progress: 0, last_duel_at: null, ...over }) as Playlist;
const song = (track_id: number, cover_url: string | null = COVER) => ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", cover_url }, elo_rating: 800, matches_played: 3 }) as Pair["track_a"];
const pair = (a: number, b: number): Pair => ({ track_a: song(a), track_b: song(b) });
const never = () => false;
const week = (id: number, day: string): FeaturedMusic => ({ day, deezer_id: id, title: `Album ${id}`, artist: "Someone", album_id: id, album: `Album ${id}`, cover_url: COVER.replace("abc", `abc${id}`) });

const album = (album_id: number) => ({ album_id, title: `Album ${album_id}`, artist: "Someone", picture_big: COVER, reason: null }) as Suggestions["albums"][number];
const final = { rankings_needed: 0, is_decided: false, is_over: false, progress: 0, finalists: [{ track: song(1).track }] } as Final;
const THURSDAY = new Date(2026, 11, 24, 15);
/** The first of each turn. */
const subjects = (known: Known) => shownOf(known, THURSDAY).shown.others.map((turn) => turn.subjects[0]!);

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
  const { shown, covers } = shownOf({ playlists: [mine], ranking: mine, pairs: [pair(12, 31), { track_a: song(4), track_b: song(5, null) }] });
  expect(shown.duels.map((duel) => duel.opens)).toEqual(["/duel/7?pair=12-31", "/duel/7?pair=4-5"]);
  expect(shown.duels[0]).toMatchObject({ heading: "Which one\ndo you prefer?", title: "Ranking 7", note: "14 duels to platinum", bar: { done: 0.5, colour: "#f2b93b" }, small: null });
  expect(shown.goal).toEqual({ title: "Ranking 7", left: 14, unit: "duels", words: "14 duels to platinum", done: 0.5 });
  expect(shown.others).toEqual([]);
  expect(covers.size).toBe(1);
  expect([...covers.keys()][0]).toMatch(/^[\w-]+\.jpg$/);
  expect(shown.duels[1]!.songs![1]!.cover).toBeNull();
  expect(shown.duels[0]!.songs![0]!.artist).toBe("Someone");
  // An album has one artist.
  expect(shownOf({ playlists: [], ranking: { ...mine, kind: "album" }, pairs: [pair(1, 2)] }).shown.duels[0]!.songs![0]!.artist).toBeNull();
});

test("all its words are in the language of the app", () => {
  speak("fr", FRENCH);
  const mine = ranking(7, { nb_comparisons: 12, nb_rounds: 5, record_progress: 0.5 });
  const { goal, duels } = shownOf({ playlists: [mine], ranking: mine, pairs: [pair(1, 2)] }).shown;
  const others = subjects({ playlists: [ranking(8, { nb_comparisons: 30, nb_rounds: 2, record_progress: 0.9, role: "owner" }), ranking(9)], final, mixes: [{ kind: "classic", playlist_ids: [8, 9] }], albums: [album(5)], weeks: [week(1, "2026-12-21")] });
  speak("en");
  expect([goal!.unit, goal!.words]).toEqual(["duels", "14 duels avant le platine"]);
  expect(duels[0]).toMatchObject({ heading: "Lequel\npréfères-tu\u202f?", label: "Lequel préfères-tu\u202f? Song 1, ou Song 2" });
  expect(others.map(({ heading, title }) => [heading, title])).toEqual([
    ["Trouve\nton top 5", "La finale"],
    ["Album\nde la semaine", "Album 1"],
    ["Bientôt l’or", "Ranking 8"],
    ["Mélange\nta musique", "Ton mix"],
    ["Trouve\nton top 5", "La finale"],
    ["À découvrir", "Album 5"],
  ]);
});

test.each(["en", "fr"] as const)("its own words hold on two short lines, and a note on one: %s", (language) => {
  speak(language, FRENCH);
  const playlists = [ranking(8, { nb_comparisons: 30, nb_rounds: 2, record_progress: 0.9, role: "owner" }), ranking(9)];
  const finals: Final[] = [final, { ...final, progress: 0.5 }, { ...final, is_decided: true, finalists: [{ ...final.finalists[0]!, is_settled: false }] }];
  const others = finals.flatMap((final) => subjects({ playlists, final, mixes: [{ kind: "classic", playlist_ids: [8, 9] }], albums: [album(5)], weeks: [week(1, "2026-12-21")] }));
  const duel = shownOf({ playlists, ranking: playlists[0], pairs: [pair(1, 2)] }).shown.duels[0]!;
  speak("en");
  for (const { heading, small, label } of [duel, ...others]) {
    expect(heading.split("\n").length).toBeLessThanOrEqual(2);
    heading.split("\n").forEach((line) => expect(line.length).toBeLessThanOrEqual(14));
    expect(`${small?.note} ${label}`).not.toContain("\n");
  }
  expect(new Set(others.map(({ heading }) => heading)).size).toBe(7);
});

test("two songs only meet once, whichever is first", () => {
  expect(apart([pair(1, 2), pair(3, 4), pair(2, 1), pair(1, 3)])).toEqual([pair(1, 2), pair(3, 4), pair(1, 3)]);
});

test("a title loses what is in brackets, unless it tells two versions apart", () => {
  const titled = (a: string, b: string) => {
    const [one, other] = [song(1), song(2)];
    return shownOf({ playlists: [], ranking: ranking(7), pairs: [{ track_a: { ...one, track: { ...one.track, title: a } }, track_b: { ...other, track: { ...other.track, title: b } } }] }).shown.duels[0]!.songs!.map((s) => s.title);
  };
  expect(titled("Stan (feat. Dido)", "(Intro)")).toEqual(["Stan", "(Intro)"]);
  expect(titled("Aerials", "Aerials (Live)")).toEqual(["Aerials", "Aerials (Live)"]);
});

test("the album of each week to come, which changes on Monday", () => {
  const weeks = [week(5, "2026-12-14"), week(1, "2026-12-21"), week(2, "2026-12-28"), week(3, "2027-01-04"), week(4, "2027-01-11")];
  const { shown, covers } = shownOf({ playlists: [], weeks, albums: [album(6)] }, THURSDAY);
  expect(shown.duels).toEqual([]);
  // Nothing else for someone who has no music.
  expect(shown.others).toHaveLength(1);
  const shownWeeks = shown.others[0]!.subjects;
  expect(shownWeeks.map(({ from }) => new Date(from!).getDay())).toEqual([1, 1, 1, 1]);
  expect(shownWeeks[0]!.from).toBeLessThanOrEqual(THURSDAY.getTime());
  expect(shownWeeks[0]!.until).toBe(shownWeeks[1]!.from);
  expect(shownWeeks[1]!.from).toBeGreaterThan(THURSDAY.getTime());
  expect(shownWeeks.map(({ title }) => title)).toEqual(["Album 1", "Album 2", "Album 3", "Album 4"]);
  expect(covers.size).toBe(4);
});

test("the album of the week leads to my ranking of it, says how far it is, and is done once its record is won", () => {
  const mine = (over: Partial<Playlist>) => subjects({ playlists: [ranking(9, { kind: "album", deezer_id: 1, role: "owner", ...over })], weeks: [week(1, "2026-12-21")] });
  expect(subjects({ playlists: [], weeks: [week(1, "2026-12-21")] })[0]).toMatchObject({ opens: "/album/1", note: "Someone", bar: null });
  expect(mine({})[0]).toMatchObject({ opens: "/ranking/9", note: "Someone", bar: null });
  expect(mine({ nb_comparisons: 3, record_progress: 0.1 })[0]).toMatchObject({ opens: "/duel/9", bar: { done: 0.1 } });
  expect(mine({ nb_comparisons: 3, record_progress: 0.1 })[0]!.isDone).toBe(false);
  expect(mine({ nb_comparisons: 60, nb_rounds: 5, record_progress: 0.1 })[0]).toMatchObject({ opens: "/duel/9", isDone: true });
});

test("what one already has is not to discover, and the others take turns at the same place", () => {
  const { others } = shownOf({ playlists: [ranking(9, { kind: "album", deezer_id: 1 })], albums: [album(1), album(2), { ...album(3), title: "Abbey Road (Remastered 2009)" }] }).shown;
  expect(others).toHaveLength(1);
  expect(others[0]!.isAny).toBe(true);
  expect(others[0]!.subjects.map(({ opens }) => opens)).toEqual(["/album/2", "/album/3"]);
  expect(others[0]!.subjects[1]!.title).toBe("Abbey Road");
});

test("a widget can ask for one kind: each is named, as in `drawn/Choice.swift`", () => {
  const playlists = [ranking(8, { nb_comparisons: 30, nb_rounds: 2, record_progress: 0.9, role: "owner" }), ranking(9)];
  const { others } = shownOf({ playlists, final, mixes: [{ kind: "classic", playlist_ids: [8, 9] }], albums: [album(5)], weeks: [week(1, "2026-12-21")] }, THURSDAY).shown;
  expect(others.map(({ kind }) => kind)).toEqual(["news", "week", "news", "mix", "news", "discovery"]);
});

test("a mix shows four covers, that come back when there are fewer", () => {
  const of = (...ids: number[]) => {
    const playlists = ids.map((id) => ranking(id, { picture_big: COVER.replace("abc", `m${id}`) }));
    return subjects({ playlists, mixes: [{ kind: "classic", playlist_ids: ids }] })[0]!.covers.map((name) => /m\d/.exec(name)![0]);
  };
  expect(of(1, 2, 3, 4, 5)).toEqual(["m1", "m2", "m3", "m4"]);
  expect(of(1, 2)).toEqual(["m1", "m2", "m2", "m1"]);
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
