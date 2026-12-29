import type { FeaturedMusic, Final, MixSummary, Pair, Playlist, Suggestions } from "@choosy/shared/api";
import { enlarged } from "@choosy/shared/cover-size";
import { isSameDuel } from "@choosy/shared/duel-line";
import { lettersOf, partsOf } from "@choosy/shared/duel-title";
import { challengersOf, isWaiting, playersOf } from "@choosy/shared/final";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { offersOf } from "@choosy/shared/mix";
import { begunOf, duelsToNext, isNearlyThere, nextUp } from "@choosy/shared/next-up";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";
import { albumOfTheWeek, mondayOf } from "@choosy/shared/weekly-album";
import { metalOf } from "@/design/theme";

/** The albums of the weeks to come are given ahead: the app may stay closed. */
const WEEKS = 4;
/** What "Another one" goes through. */
const DISCOVERIES = 5;

/** What the widget shows, as `modules/home-widget/drawn/Shown.swift` reads it, all its words in the language of the app. A cover is the name of its file. */
export interface Shown {
  /** The next record of the ranking that Home goes on with, for the lock screen. `unit`: "duels", under the number that is `left`. */
  goal: { title: string; left: number; unit: string; words: string; done: number } | null;
  duels: Subject[];
  /** What takes turns with the duels, one after the other. */
  others: Turn[];
}

/** One place among the turns. `isAny`: any of them will do, and a button gives another one. Otherwise, the one whose days have come. */
interface Turn {
  /** What one may ask a widget to show, and nothing else: `drawn/Choice.swift`. News are not to choose, they come and go. */
  kind: "week" | "mix" | "discovery" | "news";
  isAny: boolean;
  subjects: Subject[];
}

export interface Subject {
  /** At the top of the medium one, large. Our own words, two lines at most: they say where to break, "Album\nof the week". */
  heading: string;
  /** At the bottom, each on one line. */
  title: string;
  note: string;
  /** How far the next record is, 0 to 1. */
  bar: { done: number; colour: string } | null;
  /** The words of the small one, over the cover: a line, then a title. Null: the titles of the two songs are enough. */
  small: { note: string; title: string } | null;
  /** Read aloud, in place of the picture. */
  label: string;
  /** The two of a duel. */
  songs: Song[] | null;
  /** One, or four. */
  covers: string[];
  opens: string;
  /** In ms, when it is only true for a while. */
  from: number | null;
  until: number | null;
  /** Its record is won: only for a widget that shows nothing else. */
  isDone: boolean;
}

interface Song {
  title: string;
  /** An album has one artist, which is not written. */
  artist: string | null;
  letters: number;
  cover: string | null;
}

/** What the widget draws from: what the app knows already. */
export interface Known {
  playlists: Playlist[];
  ranking?: Playlist;
  /** Duels of this ranking. */
  pairs?: Pair[];
  /** The albums of the week, now and next. */
  weeks?: FeaturedMusic[];
  final?: Final;
  mixes?: MixSummary[];
  /** Albums I do not have. */
  albums?: Suggestions["albums"];
}

export const pairText = ({ track_a, track_b }: Pair) => `${track_a.track.track_id}-${track_b.track.track_id}`;

/** Without the duels that come back, whichever song is first. */
export const apart = (pairs: Pair[]) => pairs.filter((pair, i) => pairs.findIndex((other) => isSameDuel(other, pair)) === i);

/** The ranking whose duels are shown: the one that Home would go on with. When all of them just had their dose, still the closest to its record. */
export function rankingFor(playlists: Playlist[], toStart: Suggestions["to_start"], isResting: (id: number) => boolean): Playlist | undefined {
  const all = [...begunOf(playlists, isResting), ...nextUp(playlists, toStart, isResting).untouched];
  return all.find((p) => !isResting(p.playlist_id)) ?? all[0];
}

/** Without what follows them in brackets, for lack of room. Two versions of one song keep what tells them apart. */
function titlesOf({ track_a, track_b }: Pair): [string, string] {
  const whole = [track_a.track.title, track_b.track.title] as const;
  const [a, b] = [partsOf(whole[0]).name, partsOf(whole[1]).name];
  return a === b ? [...whole] : [a, b];
}

/** "Abbey Road (Remastered 2009)" is "Abbey Road" here. A playlist keeps the name that someone gave it. */
const titleOf = ({ kind = "album", title }: { kind?: Playlist["kind"]; title: string }) => (kind === "album" ? partsOf(title).name : title);

/** "Bientôt l’or" holds on one line; "Bientôt le platine" does not, and breaks before "le". */
const whole = (words: string) => words.replaceAll(" ", "\u00a0");
const onOneLine = (words: string) => words.replace("\n", " ");

/** News come between the subjects of every day, each in turn: "a, 1, b, 2, a, 3". */
const woven = (news: Turn[], everyDay: Turn[]) => (news.length === 0 ? everyDay : everyDay.length === 0 ? news : everyDay.flatMap((turn, i) => [news[i % news.length]!, turn]));

/** `covers`: the address of each one, by the name of its file. */
export function shownOf({ playlists, ranking, pairs = [], weeks = [], final, mixes = [], albums = [] }: Known, now = new Date()): { shown: Shown; covers: Map<string, string> } {
  const covers = new Map<string, string>();
  const named = (url: string) => {
    // The end of an address is what tells two covers apart.
    const name = `${url.replace(/^https?:\/\//, "").replace(/\W+/g, "-").slice(-120)}.jpg`;
    covers.set(name, url);
    return name;
  };
  /** One, or four. With two or three, they come back, two of them facing each other from corner to corner, as in `design/four.tsx`. */
  const some = (urls: (string | null)[]) => {
    const known = [...new Set(urls.flatMap((url) => (url ? [enlarged(url)] : [])))];
    return (known.length === 2 ? [0, 1, 1, 0] : known.length < 2 ? [0] : [0, 1, 2, 3]).flatMap((n) => known[n % known.length] ?? []).map(named);
  };
  const subject = (it: Pick<Subject, "heading" | "title" | "note" | "covers" | "opens"> & Partial<Subject>): Subject => ({
    bar: null, songs: null, from: null, until: null, isDone: false, small: { note: onOneLine(it.heading), title: it.title }, label: `${onOneLine(it.heading)}, ${it.title}`, ...it,
  });
  const only = (kind: Turn["kind"], one: Subject): Turn => ({ kind, isAny: false, subjects: [one] });
  const barOf = (playlist: Playlist) => ({ done: recordOf(playlist).progress, colour: metalOf(recordOf(playlist).record) });

  const song = ({ track }: Pair["track_a"], title: string): Song => ({
    title,
    artist: ranking?.kind === "album" ? null : track.artist,
    letters: lettersOf(title),
    cover: track.cover_url && named(enlarged(track.cover_url)),
  });
  const duels = !ranking ? [] : pairs.map((pair) => {
    const [a, b] = titlesOf(pair);
    return subject({
      heading: t("Which one\ndo you prefer?"), title: titleOf(ranking), note: duelsToNext(ranking), bar: barOf(ranking), small: null, label: t("Which one do you prefer? {a}, or {b}", { a, b }),
      songs: [song(pair.track_a, a), song(pair.track_b, b)], covers: [], opens: `/duel/${ranking.playlist_id}?pair=${pairText(pair)}`,
    });
  });
  const left = ranking && duelsLeft(ranking);
  const goal = !ranking || left === undefined || duels.length === 0 ? null : { title: titleOf(ranking), left, unit: tn(left, "duel // under its number", "duels // under its number"), words: duelsToNext(ranking), done: recordOf(ranking).progress };

  const news: Turn[] = [];
  if (final && isWaiting(final)) {
    const isBegun = !final.is_decided && final.progress > 0;
    const heading = challengersOf(final).length > 0 ? t("Your top 5\nis at stake") : isBegun ? t("Finish\nyour top 5") : t("Find\nyour top 5");
    news.push(only("news", subject({ heading, title: t("The final"), note: t("Your favourite songs"), small: { note: t("The final"), title: heading }, covers: some(playersOf(final).map(({ track }) => track.cover_url)), opens: "/final" })));
  }
  const near = playlists.filter((p) => p.role === "owner" && p.nb_tracks >= 2 && isNearlyThere(p)).sort((a, b) => duelsLeft(a) - duelsLeft(b))[0];
  if (near) {
    news.push(only("news", subject({ heading: t("Nearly {record}", { record: whole(goalOf(recordOf(near).next!.name)) }), title: titleOf(near), note: duelsToNext(near), bar: barOf(near), covers: some([near.picture_big ?? near.picture_med]), opens: `/duel/${near.playlist_id}` })));
  }

  const everyDay: Turn[] = [];
  const monday = mondayOf(now);
  const nth = (n: number) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7 * n);
  const ofTheWeek = Array.from({ length: WEEKS }, (_, n) => n).flatMap((n) => {
    const album = albumOfTheWeek(weeks, nth(n));
    const mine = album && playlists.find((p) => p.kind === "album" && p.deezer_id === album.album_id && p.role === "owner");
    if (!album) return [];
    const isDone = mine !== undefined && recordOf(mine).record !== undefined;
    const isBegun = mine !== undefined && mine.nb_comparisons > 0;
    return subject({
      heading: t("Album\nof the week"), title: titleOf({ title: album.title }), note: (isBegun && duelsToNext(mine)) || album.artist, bar: isBegun ? barOf(mine) : null, covers: some([album.cover_url]),
      opens: isBegun ? `/duel/${mine.playlist_id}` : mine ? `/ranking/${mine.playlist_id}` : `/album/${album.album_id}`, isDone, from: nth(n).getTime(), until: nth(n + 1).getTime(),
    });
  });
  if (ofTheWeek.length > 0) everyDay.push({ kind: "week", isAny: false, subjects: ofTheWeek });
  const mix = offersOf(mixes, playlists).find(({ kind }) => kind === "classic");
  if (mix) {
    const heading = t("Mix up\nyour music");
    everyDay.push(only("mix", subject({ heading, title: t("Your mix"), note: t("A bit of everything"), small: { note: t("Your mix"), title: heading }, covers: some(mix.music.map((p) => p.picture_big ?? p.picture_med)), opens: "/mix" })));
  }
  const unknown = albums.filter((a) => !playlists.some((p) => p.kind === "album" && p.deezer_id === a.album_id)).slice(0, DISCOVERIES);
  // For someone who has no music yet, one album at a time: that of the week.
  if (playlists.length > 0 && unknown.length > 0) {
    everyDay.push({ kind: "discovery", isAny: true, subjects: unknown.map((a) => subject({ heading: t("To discover"), title: titleOf({ title: a.title }), note: a.artist, covers: some([a.picture_big ?? a.picture_med]), opens: `/album/${a.album_id}` })) });
  }
  return { shown: { goal, duels, others: woven(news, everyDay) }, covers };
}
