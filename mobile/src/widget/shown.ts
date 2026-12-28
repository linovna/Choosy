import type { FeaturedMusic, Pair, Playlist, Suggestions } from "@choosy/shared/api";
import { enlarged } from "@choosy/shared/cover-size";
import { isSameDuel } from "@choosy/shared/duel-line";
import { lettersOf, partsOf } from "@choosy/shared/duel-title";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { begunOf, duelsToNext, nextUp } from "@choosy/shared/next-up";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { albumOfTheWeek, mondayOf } from "@choosy/shared/weekly-album";
import { metalOf } from "@/design/theme";

/** The albums of the weeks to come are given ahead: the app may stay closed. */
const WEEKS = 4;

/** What the widget shows, as `modules/home-widget/drawn/Shown.swift` reads it, all its words in the language of the app. A cover is the name of its file. */
export interface Shown {
  /** When it was made, in ms: from there, the duels take turns. */
  at: number;
  /** The next record of their ranking. `unit`: "duels", under the number that is `left`. */
  goal: { title: string; left: number; unit: string; words: string; done: number; colour: string } | null;
  /** `label`: read aloud, in place of the card. */
  duels: { question: string; label: string; songs: Song[]; opens: string }[];
  /** In place of the duels, for someone who has nothing to rank. */
  weeks: { from: number; heading: string; action: string; title: string; artist: string; cover: string | null; opens: string }[];
}

interface Song {
  title: string;
  /** An album has one artist, which is not written. */
  artist: string | null;
  letters: number;
  cover: string | null;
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

/** `albums`: those of the week, now and next. `covers`: the address of each one, by the name of its file. */
export function shownOf(ranking: Playlist | undefined, pairs: Pair[], playlists: Playlist[], albums: FeaturedMusic[], now = new Date()): { shown: Shown; covers: Map<string, string> } {
  const covers = new Map<string, string>();
  const named = (url: string) => {
    // The end of an address is what tells two covers apart.
    const name = `${url.replace(/^https?:\/\//, "").replace(/\W+/g, "-").slice(-120)}.jpg`;
    covers.set(name, url);
    return name;
  };
  const at = now.getTime();
  if (ranking && pairs.length > 0) {
    const { record, progress } = recordOf(ranking);
    const left = duelsLeft(ranking);
    const song = ({ track }: Pair["track_a"], title: string): Song => ({
      title,
      artist: ranking.kind === "album" ? null : track.artist,
      letters: lettersOf(title),
      cover: track.cover_url && named(enlarged(track.cover_url)),
    });
    const goal = { title: ranking.title, left, unit: tn(left, "duel // under its number", "duels // under its number"), words: duelsToNext(ranking), done: progress, colour: metalOf(record) };
    const duels = pairs.map((pair) => {
      const [a, b] = titlesOf(pair);
      return { question: t("Which one do you prefer?"), label: t("Which one do you prefer? {a}, or {b}", { a, b }), songs: [song(pair.track_a, a), song(pair.track_b, b)], opens: `/duel/${ranking.playlist_id}?pair=${pairText(pair)}` };
    });
    return { shown: { at, goal, duels, weeks: [] }, covers };
  }
  const monday = mondayOf(now);
  const weeks = Array.from({ length: WEEKS }, (_, n) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7 * n)).flatMap((from) => {
    const album = albumOfTheWeek(albums, from);
    if (!album) return [];
    const mine = playlists.find((p) => p.kind === "album" && p.deezer_id === album.album_id);
    return { from: from.getTime(), heading: t("Album of the week"), action: t("Rank it"), title: album.title, artist: album.artist, cover: album.cover_url ? named(enlarged(album.cover_url)) : null, opens: mine ? `/ranking/${mine.playlist_id}` : `/album/${album.album_id}` };
  });
  return { shown: { at, goal: null, duels: [], weeks }, covers };
}
