import type { Playlist } from "@/lib/api";
import { normalize } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { RECORD_NAMES, recordOf } from "@/lib/ranking";

/** How far the rankings are, to keep only some of them. */
export const STATUSES = {
  new: { label: "Not started", has: (p: Playlist) => p.nb_comparisons === 0 },
  started: { label: "In progress", has: (p: Playlist) => p.nb_comparisons > 0 && !recordOf(p).record },
  ranked: { label: "Ranked", has: (p: Playlist) => recordOf(p).record !== undefined },
} as const;
export type Status = keyof typeof STATUSES;

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
/** Each record is worth a whole ranking: 1.5 is half way from gold to platinum. */
export const completionOf = (p: Playlist) => {
  const { record, next, progress } = recordOf(p);
  return (record ? RECORD_NAMES.indexOf(record) + 1 : 0) + (next ? progress : 0);
};

/** `order`: the way one expects first; `down` tells which way that is. */
export const SORTS = {
  played: { label: "Last played", down: true, order: (a: Playlist, b: Playlist) => (b.last_duel_at ?? "").localeCompare(a.last_duel_at ?? "") },
  progress: { label: "Progress", down: true, order: (a: Playlist, b: Playlist) => completionOf(b) - completionOf(a) },
  duels: { label: "Duels", down: true, order: (a: Playlist, b: Playlist) => b.nb_comparisons - a.nb_comparisons },
  tracks: { label: "Tracks", down: true, order: (a: Playlist, b: Playlist) => b.nb_tracks - a.nb_tracks },
  // Equal for all: the latest import first, as below.
  added: { label: "Date added", down: true, order: (a: Playlist, b: Playlist) => b.playlist_id - a.playlist_id },
  title: { label: "Title", down: false, order: (a: Playlist, b: Playlist) => text(a.title, b.title) },
  artist: { label: "Artist", down: false, order: (a: Playlist, b: Playlist) => text(authorOf(a) ?? "", authorOf(b) ?? "") || text(a.title, b.title) },
} as const;
export type Sort = keyof typeof SORTS;

export interface Filters {
  search: string;
  kind: Playlist["kind"] | null;
  status: Status | null;
  sort: Sort;
  /** The other way round: the least advanced first, for instance. */
  reversed: boolean;
}

const oneOf = <T extends string>(value: string | null, among: readonly T[]) => among.find((v) => v === value) ?? null;

/** In the address, so that Back finds them again, and a link can lead to a part of the list. */
export const readFilters = (params: URLSearchParams): Filters => ({
  search: params.get("q") ?? "",
  kind: oneOf(params.get("kind"), ["album", "playlist"]),
  status: oneOf(params.get("status"), Object.keys(STATUSES) as Status[]),
  sort: oneOf(params.get("sort"), Object.keys(SORTS) as Sort[]) ?? "played",
  reversed: params.has("reversed"),
});

export const writeFilters = ({ search, kind, status, sort, reversed }: Filters): Record<string, string> => ({
  ...(search && { q: search }),
  ...(kind && { kind }),
  ...(status && { status }),
  ...(sort !== "played" && { sort }),
  ...(reversed && { reversed: "" }),
});

/** What the filters keep, apart from the kind and the status: those count what each choice would show. */
export function found(playlists: Playlist[], search: string) {
  const needle = normalize(search);
  return playlists.filter((p) => normalize(`${p.title} ${authorOf(p) ?? ""}`).includes(needle));
}

export function sorted(playlists: Playlist[], { sort, reversed }: Pick<Filters, "sort" | "reversed">) {
  const way = reversed ? -1 : 1;
  return [...playlists].sort((a, b) => way * SORTS[sort].order(a, b) || b.playlist_id - a.playlist_id);
}
