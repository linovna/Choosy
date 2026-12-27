import type { Pair, Playlist, RankedTrack, RecordName } from "./api";
import { plural } from "./format";

/** Duels a track needs to find its level. */
export const PLACEMENT_MATCHES = 5;
/** Two duels per track on average: before that, the top 3 is mostly luck. */
export const PODIUM_FROM = 0.4;

/** How far the placement of these tracks is, 0 to 1, as the server counts it for a whole ranking. */
export const placementOf = (tracks: RankedTrack[]) =>
  tracks.reduce((sum, t) => sum + Math.min(t.matches_played, PLACEMENT_MATCHES), 0) / Math.max(1, tracks.length * PLACEMENT_MATCHES);

/** Where a track is in another ranking, and how many places higher it is in this one: below zero, it is lower. */
export interface Move {
  place: number;
  up: number;
}

type Placed = Pick<RankedTrack, "track" | "matches_played">;

/** From one ranking of the same music to another, by track id. Nothing for a track that one of them has not ranked yet. */
export function movesFrom(other: Placed[], here: Placed[]): Map<number, Move> {
  const placesIn = (tracks: Placed[]) => new Map(tracks.flatMap((t, i) => (t.matches_played > 0 ? [[t.track.track_id, i + 1] as const] : [])));
  const places = placesIn(other);
  return new Map(
    [...placesIn(here)].flatMap(([id, at]) => {
      const place = places.get(id);
      return place === undefined ? [] : [[id, { place, up: place - at }] as const];
    }),
  );
}

/** Duels that every track must have played to earn each record, as on the server. */
export const RECORDS: { name: RecordName; rounds: number }[] = [
  { name: "gold", rounds: PLACEMENT_MATCHES },
  { name: "platinum", rounds: 10 },
  { name: "diamond", rounds: 20 },
];

export const RECORD_NAMES = RECORDS.map((r) => r.name);

type Progress = Pick<Playlist, "nb_rounds" | "record_progress">;

/** The record a ranking has, the next one, and how far it is from it, 0 to 1. */
export function recordOf({ nb_rounds, record_progress }: Progress) {
  const reached = RECORDS.filter((r) => nb_rounds >= r.rounds).length;
  return { record: RECORDS[reached - 1]?.name, next: RECORDS[reached], progress: record_progress };
}

/** About how many duels are left before the next record: a duel counts for two tracks. 0 with the last one. */
export function duelsLeft(playlist: Progress & Pick<Playlist, "nb_tracks">) {
  const { next, progress } = recordOf(playlist);
  if (!next) return 0;
  const since = RECORDS[RECORDS.indexOf(next) - 1]?.rounds ?? 0;
  return Math.max(1, Math.round(((1 - progress) * (next.rounds - since) * playlist.nb_tracks) / 2));
}

/** On the page of an album or of a playlist, always. */
export const rankedBy = (people: number) => (people > 0 ? `Ranked by ${plural(people, "person", "people")}` : "No public ranking yet");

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

/** For each row, whether it is in the same group of ties as the one above, and as the one below. */
export function tiesOf(rows: { tie_group: number | null }[]) {
  const tied = (i: number, j: number) => rows[i]?.tie_group != null && rows[i].tie_group === rows[j]?.tie_group;
  return rows.map((_, i) => ({ tiedAbove: tied(i, i - 1), tiedBelow: tied(i, i + 1) }));
}

type Advanced = Pick<Playlist, "nb_rounds" | "placement_progress" | "nb_comparisons">;
/** The most advanced first: it says the most of whoever ranked it, and there is something to compare with. */
export const further = (a: Advanced, b: Advanced) => b.nb_rounds - a.nb_rounds || b.placement_progress - a.placement_progress || b.nb_comparisons - a.nb_comparisons;

/** What its duels say of a song of my ranking, and which one next to it is not told apart yet. */
export function duelsOf(row: RankedTrack, tracks: RankedTrack[]): string {
  const at = tracks.indexOf(row);
  const rival = row.tie_group === null ? undefined : [tracks[at - 1], tracks[at + 1]].find((t) => t?.tie_group === row.tie_group && t.matches_played > 0);
  return told(row.matches_played, row.wins, row.draws) + (rival ? ` Too close to ${rival.track.title} to be sure: a few more duels will tell.` : "");
}

function told(played: number, wins: number, draws: number): string {
  if (played === 0) return "Not in a duel yet.";
  if (played === 1) return wins ? "Won its only duel." : draws ? "Level in its only duel." : "Lost its only duel.";
  const level = draws > 0 ? `, ${draws} level` : "";
  if (wins === played) return `Won its ${played} duels.`;
  if (wins === 0 && draws === 0) return `Lost its ${played} duels.`;
  return `Won ${wins} of its ${plural(played, "duel")}${level}.`;
}

/** What makes a duel more than another one, never which of the two is ahead. */
export function stakesOf(playlist: Pick<Playlist, "placement_progress">, rows: RankedTrack[], { track_a, track_b }: Pair): string | null {
  if (playlist.placement_progress < PODIUM_FROM || !track_a.matches_played || !track_b.matches_played) return null;
  const pair = [track_a.track.track_id, track_b.track.track_id];
  const lower = Math.min(track_a.elo_rating, track_b.elo_rating);
  // The place of the second one of the two.
  const place = 2 + rows.filter((r) => r.matches_played > 0 && r.elo_rating > lower && !pair.includes(r.track.track_id)).length;
  return place === 2 ? "First place at stake" : place <= Math.min(5, Math.max(3, Math.round(rows.length / 4))) ? "Two of your favourites" : null;
}
