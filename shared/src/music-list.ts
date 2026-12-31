import type { Playlist, SongFound } from "./api";
import { compareNames, normalize } from "./format";
import { phrase } from "./i18n";
import { authorOf } from "./kinds";
import { RECORD_NAMES, recordOf } from "./ranking";

/** How far the rankings are, to keep only some of them. */
export const STATUSES = {
  new: { label: phrase("Not started"), has: (p: Playlist) => p.nb_comparisons === 0 },
  started: { label: phrase("In progress"), has: (p: Playlist) => p.nb_comparisons > 0 && !recordOf(p).record },
  ranked: { label: phrase("Ranked"), has: (p: Playlist) => recordOf(p).record !== undefined },
  gold: { label: phrase("Gold"), has: (p: Playlist) => recordOf(p).record === "gold" },
  platinum: { label: phrase("Platinum"), has: (p: Playlist) => recordOf(p).record === "platinum" },
  diamond: { label: phrase("Diamond"), has: (p: Playlist) => recordOf(p).record === "diamond" },
  archived: { label: phrase("Archived"), has: (p: Playlist) => p.is_archived },
} as const;
export type Status = keyof typeof STATUSES;

/** An archived ranking only shows among the archived ones, or when it is looked for by its name. */
export const isListed = (p: Playlist, status: Status | null, search: string) => status === "archived" || search !== "" || !p.is_archived;

/** Each record is worth a whole ranking: 1.5 is half way from gold to platinum. */
export const completionOf = (p: Playlist) => {
  const { record, next, progress } = recordOf(p);
  return (record ? RECORD_NAMES.indexOf(record) + 1 : 0) + (next ? progress : 0);
};

/** `order`: the way one expects first; `down` tells which way that is. */
export const SORTS = {
  played: { label: phrase("Last played"), down: true, order: (a: Playlist, b: Playlist) => (b.last_duel_at ?? "").localeCompare(a.last_duel_at ?? "") },
  progress: { label: phrase("Progress"), down: true, order: (a: Playlist, b: Playlist) => completionOf(b) - completionOf(a) },
  duels: { label: phrase("Duels"), down: true, order: (a: Playlist, b: Playlist) => b.nb_comparisons - a.nb_comparisons },
  tracks: { label: phrase("Tracks"), down: true, order: (a: Playlist, b: Playlist) => b.nb_tracks - a.nb_tracks },
  // Equal for all: the latest import first, as below.
  added: { label: phrase("Date added"), down: true, order: (a: Playlist, b: Playlist) => b.playlist_id - a.playlist_id },
  title: { label: phrase("Title"), down: false, order: (a: Playlist, b: Playlist) => compareNames(a.title, b.title) },
  artist: { label: phrase("Artist"), down: false, order: (a: Playlist, b: Playlist) => compareNames(authorOf(a) ?? "", authorOf(b) ?? "") || compareNames(a.title, b.title) },
} as const;
export type Sort = keyof typeof SORTS;

/** The albums I have, by their numbers on Deezer. Not those of others that I follow. */
export const myAlbums = (playlists: Playlist[] | undefined) => new Map(playlists?.filter((p) => p.kind === "album" && p.role === "owner").map((p) => [p.deezer_id, p]));

/** What the filters keep, apart from the kind and the status: those count what each choice would show. */
export function found(playlists: Playlist[], search: string) {
  const needle = normalize(search);
  return playlists.filter((p) => normalize(`${p.title} ${authorOf(p) ?? ""}`).includes(needle));
}

export function sorted(playlists: Playlist[], { sort, reversed }: { sort: Sort; /** The other way round: the least advanced first, for instance. */ reversed?: boolean }) {
  const way = reversed ? -1 : 1;
  return [...playlists].sort((a, b) => way * SORTS[sort].order(a, b) || b.playlist_id - a.playlist_id);
}

export interface Match {
  playlist: Playlist;
  /** What was found is one of its songs. */
  song?: SongFound;
}

/** In one's own music: the titles that start with this text, those that contain it, the artists, then the songs. Each ranking comes once. */
export function searched(playlists: Playlist[], songs: SongFound[], text: string): Match[] {
  const needle = normalize(text);
  if (!needle) return [];
  const rank = (p: Playlist) => {
    const title = normalize(p.title);
    if (title.startsWith(needle)) return 0;
    if (title.includes(needle)) return 1;
    return normalize(authorOf(p) ?? "").includes(needle) ? 2 : 3;
  };
  const byName: Match[] = playlists
    .map((playlist) => ({ playlist, rank: rank(playlist) }))
    .filter((found) => found.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map(({ playlist }) => ({ playlist }));
  const seen = new Set(byName.map(({ playlist }) => playlist.playlist_id));
  const bySong = songs.flatMap((song) => {
    const playlist = playlists.find((p) => p.playlist_id === song.playlist_id);
    return playlist && !seen.has(song.playlist_id) ? [{ playlist, song }] : [];
  });
  return [...byName, ...bySong];
}
