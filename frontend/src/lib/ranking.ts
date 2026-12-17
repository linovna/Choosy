import type { Playlist, RankedTrack, RecordName } from "@/lib/api";

/** Duels a track needs to find its level. */
export const PLACEMENT_MATCHES = 5;
/** Two duels per track on average: before that, the top 3 is mostly luck. */
export const PODIUM_FROM = 0.4;

/** How far the placement of these tracks is, 0 to 1, as the server counts it for a whole ranking. */
export const placementOf = (tracks: RankedTrack[]) =>
  tracks.reduce((sum, t) => sum + Math.min(t.matches_played, PLACEMENT_MATCHES), 0) / Math.max(1, tracks.length * PLACEMENT_MATCHES);

/** Duels that every track must have played to earn each record, as on the server. */
export const RECORDS: { name: RecordName; rounds: number }[] = [
  { name: "gold", rounds: PLACEMENT_MATCHES },
  { name: "platinum", rounds: 10 },
  { name: "diamond", rounds: 20 },
];

/** The numbers of the first three of a ranking. */
export const TOP_THREE = "font-bold text-foreground";

export const RECORD_NAMES = RECORDS.map((r) => r.name);

/** The record a ranking has, the next one, and how far it is from it, 0 to 1. */
export function recordOf({ placement_progress, nb_rounds }: Pick<Playlist, "placement_progress" | "nb_rounds">) {
  const reached = RECORDS.filter((r) => nb_rounds >= r.rounds).length;
  const record = RECORDS[reached - 1];
  const next = RECORDS[reached];
  // Up to the first one, each duel counts. Then one step per round: a duel more for every track.
  const progress = !record ? placement_progress : next ? (nb_rounds - record.rounds) / (next.rounds - record.rounds) : 1;
  return { record: record?.name, next, progress };
}

/** About how many duels are left before the next record: a duel counts for two tracks. 0 with the last one. */
export function duelsLeft(playlist: Pick<Playlist, "placement_progress" | "nb_rounds" | "nb_tracks">) {
  const { record, next } = recordOf(playlist);
  if (!next) return 0;
  const perTrack = record ? next.rounds - playlist.nb_rounds : (1 - playlist.placement_progress) * next.rounds;
  return Math.max(1, Math.round((perTrack * playlist.nb_tracks) / 2));
}

/** The server does not count further: beyond, the figure would mean nothing. */
const MOST_RARE = 1000;

/** How rare a first track as far ahead is. */
export function rarityOf(oneIn: number, kind: Playlist["kind"]) {
  return `${oneIn < MOST_RARE ? "Only one" : "Fewer than one"} ${kind} in ${oneIn} has such a clear favourite.`;
}

export function countRecords(playlists: Playlist[]): Record<RecordName, number> {
  const counts = { gold: 0, platinum: 0, diamond: 0 };
  for (const { record } of playlists.map(recordOf)) if (record) counts[record]++;
  return counts;
}

/** From here, being preferred counts as always: there is always someone to prefer another track. */
export const AS_GOOD_AS_ALWAYS = 0.96;

/** How often a track of an album is preferred to another one, as a mark out of ten. 5 is as often as not. */
export function popularityOf(score: number): number {
  const mark = 5 + (5 * (score - 0.5)) / (AS_GOOD_AS_ALWAYS - 0.5);
  return Math.round(Math.max(0, Math.min(10, mark)) * 10) / 10;
}

/** With one decimal, which a full mark and a zero do not need. */
export const formatMark = (mark: number) => (mark === 10 || mark === 0 ? String(mark) : mark.toFixed(1));
