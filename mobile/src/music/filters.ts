import type { Playlist } from "@choosy/shared/api";
import { SORTS } from "@choosy/shared/music-list";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { colors, metals } from "@/design/theme";

const isStarted = (p: Playlist) => p.nb_comparisons > 0;
/** Those begun, the closest first; then those to begin, and those with nothing left to win. */
const toNext = (p: Playlist) => (!recordOf(p).next ? 2e6 : isStarted(p) ? duelsLeft(p) : 1e6);

/** `short`: on the button, where the whole name would take the place of the others. */
export const ORDERS = {
  last: { label: "Last duel", order: SORTS.played.order },
  closest: { label: "Closest to a record", short: "Closest", order: (a: Playlist, b: Playlist) => toNext(a) - toNext(b) },
  title: { label: "Title", order: SORTS.title.order },
  artist: { label: "Artist", order: SORTS.artist.order },
} as const;
export type Order = keyof typeof ORDERS;

export const KINDS = { album: "Albums", playlist: "Playlists" } as const;
export type Kind = keyof typeof KINDS;

/** Each ranking is in one of these only, the one of the colour of its bar. */
export const STEPS = {
  fresh: { label: "Not started", color: colors.empty, has: (p: Playlist) => !isStarted(p) },
  started: { label: "Started", color: colors.purple, has: (p: Playlist) => isStarted(p) && !recordOf(p).record },
  gold: { label: "Gold", color: metals.gold, has: (p: Playlist) => recordOf(p).record === "gold" },
  platinum: { label: "Platinum", color: metals.platinum, has: (p: Playlist) => recordOf(p).record === "platinum" },
  diamond: { label: "Diamond", color: metals.diamond, has: (p: Playlist) => recordOf(p).record === "diamond" },
} as const;
export type Step = keyof typeof STEPS;

export interface Shown {
  order: Order;
  kind: Kind | null;
  step: Step | null;
}

export const listed = (playlists: Playlist[], { order, kind, step }: Shown) =>
  playlists.filter((p) => (!kind || p.kind === kind) && (!step || STEPS[step].has(p))).sort((a, b) => ORDERS[order].order(a, b) || b.playlist_id - a.playlist_id);
