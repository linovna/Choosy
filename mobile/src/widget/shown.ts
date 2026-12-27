import type { Pair, Playlist, Suggestions } from "@choosy/shared/api";
import { coverUrl, enlarged } from "@choosy/shared/cover-size";
import { isSameDuel } from "@choosy/shared/duel-line";
import { plural } from "@choosy/shared/format";
import { begunOf, nextUp } from "@choosy/shared/next-up";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { albumOfTheWeek } from "@choosy/shared/weekly-album";
import { metalOf } from "@/design/theme";
import { lettersOf } from "@/duel/letters";

/** The albums of the weeks to come are given ahead: the app may stay closed. */
const WEEKS = 4;

/** What the widget shows, as `modules/home-widget/drawn/Shown.swift` reads it. A cover is the name of its file. */
export interface Shown {
  /** When it was made, in ms: from there, the duels take turns. */
  at: number;
  /** The next record of their ranking. Its words are ready to be written. */
  goal: { title: string; left: number; words: string; done: number; colour: string } | null;
  duels: { songs: Song[]; opens: string }[];
  /** In place of the duels, for someone who has nothing to rank. */
  weeks: { from: number; title: string; artist: string; cover: string; opens: string }[];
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

/** Without what follows it in brackets, "(feat. Someone)", for lack of room. */
const short = (title: string) => title.replace(/\s*[([].*$/, "") || title;

/** Two versions of one song keep what tells them apart. */
function titlesOf({ track_a, track_b }: Pair): [string, string] {
  const whole = [track_a.track.title, track_b.track.title] as const;
  const [a, b] = [short(whole[0]), short(whole[1])];
  return a === b ? [...whole] : [a, b];
}

/** `covers`: the address of each one, by the name of its file. */
export function shownOf(ranking: Playlist | undefined, pairs: Pair[], playlists: Playlist[], now = new Date()): { shown: Shown; covers: Map<string, string> } {
  const covers = new Map<string, string>();
  const named = (url: string) => {
    // The end of an address is what tells two covers apart.
    const name = `${url.replace(/^https?:\/\//, "").replace(/\W+/g, "-").slice(-120)}.jpg`;
    covers.set(name, url);
    return name;
  };
  const at = now.getTime();
  if (ranking && pairs.length > 0) {
    const { record, next, progress } = recordOf(ranking);
    const left = duelsLeft(ranking);
    const song = ({ track }: Pair["track_a"], title: string): Song => ({
      title,
      artist: ranking.kind === "album" ? null : track.artist,
      letters: lettersOf(title),
      cover: track.cover_url && named(enlarged(track.cover_url)),
    });
    const goal = { title: ranking.title, left, words: `${plural(left, "duel")} to ${next?.name ?? "go"}`, done: progress, colour: metalOf(record) };
    const duels = pairs.map((pair) => {
      const [a, b] = titlesOf(pair);
      return { songs: [song(pair.track_a, a), song(pair.track_b, b)], opens: `/duel/${ranking.playlist_id}?pair=${pairText(pair)}` };
    });
    return { shown: { at, goal, duels, weeks: [] }, covers };
  }
  const weeks = Array.from({ length: WEEKS }, (_, n) => {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + 7 * n);
    const album = albumOfTheWeek(from);
    const mine = playlists.find((p) => p.kind === "album" && p.deezer_id === album.id);
    return { from: from.getTime(), title: album.title, artist: album.artist, cover: named(coverUrl(album, 1000)), opens: mine ? `/ranking/${mine.playlist_id}` : `/album/${album.id}` };
  });
  return { shown: { at, goal: null, duels: [], weeks }, covers };
}
