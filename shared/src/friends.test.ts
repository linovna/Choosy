import { afterEach, expect, test } from "vitest";
import type { FriendTaste, Playlist, ProfilePlaylist } from "./api";
import { albumToAsk, alikeOn, exchangeReason, exchangeTitle, friendLines, inOrder, musicToTry, type Friend, type IsAway } from "./friends";
import { prediction, verdict } from "./compatibility";
import { FRENCH } from "./fr/french";
import { speak } from "./i18n";

afterEach(() => speak("en"));

const NOW = new Date("2026-12-25T12:00:00Z").getTime();
let id = 0;
const friend = (username: string, taste: Partial<FriendTaste> = {}): Friend => {
  id += 1;
  return {
    user_id: id, code: username, username, avatar_url: null, avatar_design: null, record_skin: null,
    taste: {
      user_id: id, compatibility: 0.7, friends_since: "2026-03-01T00:00:00Z", nb_in_common: 2,
      records: { gold: 0, platinum: 0, diamond: 0 }, best_record: null, both_love: null, divides: null, ...taste,
    },
  };
};
const diamond = { records: { gold: 3, platinum: 0, diamond: 1 }, best_record: "Brol" };

test("two lines in a row are not of the same kind when there is something else to say", () => {
  const all = [friend("Ana", { both_love: "Creep" }), friend("Ben", { both_love: "Karma Police", ...diamond }), friend("Cleo", { both_love: "Airbag" }), friend("Dan", { both_love: "Lucky" })];
  expect(friendLines(all, NOW)).toEqual(["You both love Creep", "A diamond on Brol", "You both love Airbag", "You both love Lucky"]);
});

test("those who hardly agree are told what divides them first", () => {
  expect(friendLines([friend("Ana", { compatibility: 0.4, both_love: "Creep", divides: "Brol" })], NOW)).toEqual(["You disagree on Brol"]);
});

test("without anything to tell, what we could do", () => {
  expect(friendLines([friend("Ana", { nb_in_common: 0, compatibility: null }), friend("Ben", { nb_in_common: 1 })], NOW)).toEqual(["Rank something in common", "1 ranking in common"]);
});

test("a new friend whom nothing compares comes first, for a week", () => {
  const lately = friend("Zoe", { compatibility: null, nb_in_common: 0, friends_since: "2026-12-22T00:00:00Z" });
  const before = friend("Yan", { compatibility: null, nb_in_common: 0, friends_since: "2026-12-10T00:00:00Z" });
  const names = (order: Parameters<typeof inOrder>[1]) => inOrder([before, friend("Ana"), lately, friend("Ben", { compatibility: 0.9 })], order, NOW).map(({ friend }) => friend.username);
  expect(names("closest")).toEqual(["Zoe", "Ben", "Ana", "Yan"]);
  expect(names("different")).toEqual(["Ana", "Ben", "Yan", "Zoe"]);
  expect(names("name")).toEqual(["Ana", "Ben", "Yan", "Zoe"]);
  expect(names("newest")[0]).toBe("Zoe");
});

test("the line says what the order looks at", () => {
  const all = [friend("Ana"), friend("Ben", diamond)];
  expect(inOrder(all, "records", NOW).map(({ line }) => line)).toEqual(["1 diamond, 3 gold", "No record yet"]);
  expect(inOrder(all, "common", NOW)[0]!.line).toBe("2 rankings in common");
  expect(inOrder(all, "newest", NOW)[0]!.line).toBe("Friends since March 2026");
});

test("what a friend went the furthest on, among what I have not begun", () => {
  const ranking = (deezer_id: number, nb_rounds: number, more: Partial<ProfilePlaylist> = {}) => ({ kind: "album", deezer_id, nb_rounds, placement_progress: 1, nb_comparisons: 50, ...more }) as ProfilePlaylist;
  const mine = [ranking(1, 9), ranking(2, 0, { nb_comparisons: 0 })] as unknown as Playlist[];
  const theirs = [ranking(1, 30), ranking(1, 5, { kind: "playlist" }), ranking(2, 12), ranking(3, 0, { placement_progress: 0.1 })];
  expect(musicToTry(theirs, mine)).toBe(theirs[2]);
  expect(musicToTry(theirs.slice(0, 2), mine)?.kind).toBe("playlist");
  expect(musicToTry([theirs[0]!, theirs[3]!], mine)).toBeUndefined();
  expect([null, 0.95, 0.2].map(exchangeTitle)).toEqual(["Do you hear the same thing?", "Your next love in common?", "Your next disagreement?"]);
});

test("what is put away leaves its place to the next one, for me and for each friend apart", () => {
  const ranking = (deezer_id: number, nb_rounds: number) => ({ playlist_id: deezer_id, kind: "album", role: "owner", deezer_id, nb_rounds, placement_progress: 1, nb_comparisons: 50 }) as Playlist & ProfilePlaylist;
  const [best, next] = [ranking(1, 30), ranking(2, 5)];
  const [ana, ben] = [friend("Ana"), friend("Ben")];
  const isAway: IsAway = (kind, id, friendId = 0) => kind === "album" && id === 1 && (friendId === 0 || friendId === ana.user_id);
  expect(musicToTry([best, next], [], isAway)).toBe(next);
  // Even once asked: it would stay there until they rank it.
  expect(albumToAsk(ana, [], [best, next], [{ user_id: ana.user_id, playlist_id: 1 }], isAway)).toBe(next);
  expect(albumToAsk(ben, [], [best, next], [], isAway)).toBe(best);
});

test("why it is offered fits beside its cover, and the figure of an agreement is only said when it is one", () => {
  const said = [0, 10].flatMap((nb_rounds) => [true, false].map((isMine) => exchangeReason({ nb_rounds, record_progress: 0 }, isMine)));
  expect(said).toEqual(["You ranked it", "They ranked it", "Your platinum record", "Platinum record"]);
  expect([0.834, 0.59, null].map((compatibility) => alikeOn({ compatibility }))).toEqual(["83% alike on it", undefined, undefined]);
});

test("in French, what is said of a friend has its plural and its elisions", () => {
  speak("fr", FRENCH);
  const line = (taste: Partial<FriendTaste>, order: Parameters<typeof inOrder>[1] = "closest") => inOrder([friend("Ana", taste)], order, NOW)[0]!.line;
  expect([line({ both_love: "Creep" }), line(diamond), line({ nb_in_common: 1 }), line({}), line(diamond, "records"), line({}, "newest")]).toEqual([
    "Vous adorez Creep", "Un disque de diamant sur Brol", "1 classement en commun", "2 classements en commun", "1 de diamant, 3 d’or", "Depuis mars 2026",
  ]);
  expect(exchangeReason({ nb_rounds: 5, record_progress: 0 }, true)).toBe("Tu as l’or");
  expect(alikeOn({ compatibility: 0.83 })).toBe("D’accord à 83\u202f%");
  expect([verdict(0.95), prediction(0.7)]).toEqual(["À quand le mariage\u202f?", "Sur 10 duels, vous choisiriez le même titre environ 7 fois."]);
});
