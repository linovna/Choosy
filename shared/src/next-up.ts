import type { Playlist, Suggestions } from "./api";
import { percent, plural } from "./format";
import { t } from "./i18n";
import { duelsLeft, recordOf } from "./ranking";
import { goalOf } from "./record-names";

const DAY_MS = 86_400_000;
/** One row. */
const STARTED = 12;
/** So few duels that the record can be won at once. */
const NEARLY = 10;

/** "13 duels to gold". Nothing after the last record. */
export function duelsToNext(playlist: Parameters<typeof duelsLeft>[0]): string {
  const { next } = recordOf(playlist);
  return next ? t("{duels} to {record}", { duels: plural(duelsLeft(playlist), "duel"), record: goalOf(next.name) }) : "";
}

/** How far the next record is, for who touches the ring. After the last one, there is none. */
export function wayToNext(playlist: Parameters<typeof duelsLeft>[0]): string {
  const { next, progress } = recordOf(playlist);
  return next
    ? t("{share} of the way to {record}, {duels} left", { share: percent(progress), record: goalOf(next.name), duels: plural(duelsLeft(playlist), "duel") })
    : t("Diamond, the highest one");
}

/** Whether the next record of a ranking is a few duels away. */
export const isNearlyThere = (p: Playlist) => p.nb_comparisons > 0 && recordOf(p).next !== undefined && duelsLeft(p) <= NEARLY;

/** What I have begun and not archived, the closest to its next record first. One that just had its dose waits at the end. */
export const begunOf = (playlists: Playlist[], isResting: (id: number) => boolean) =>
  playlists
    .filter((p) => p.nb_tracks >= 2 && !p.is_archived && p.nb_comparisons > 0 && recordOf(p).next)
    .sort((a, b) => Number(isResting(a.playlist_id)) - Number(isResting(b.playlist_id)) || duelsLeft(a) - duelsLeft(b));

/**
 * My rankings, sorted into what to do next. `started`: to go on with. Those a few duels away from a record come first, then
 * those without one before those that only have a better one to earn, the close ones and those played lately first. One that
 * just had its dose waits. An archived one is in neither.
 * `untouched`: to start, as the server sorts them, then the latest import.
 */
export function nextUp(playlists: Playlist[], toStart: Suggestions["to_start"], isResting: (id: number) => boolean, now = Date.now()) {
  const playable = playlists.filter((p) => p.nb_tracks >= 2 && !p.is_archived);
  const worth = (p: Playlist) => {
    const { record } = recordOf(p);
    const days = p.last_duel_at ? Math.max(0, now - Date.parse(p.last_duel_at)) / DAY_MS : Infinity;
    return (isNearlyThere(p) ? 4 : 0) + (record ? 0 : 2) + 1 / (1 + duelsLeft(p) / 15) + 1 / (1 + days / 7) - (isResting(p.playlist_id) ? 10 : 0);
  };
  const place = new Map(toStart.map((s, i) => [s.playlist_id, i]));
  const placeOf = (p: Playlist) => place.get(p.playlist_id) ?? Infinity;
  return {
    started: playable
      .filter((p) => p.nb_comparisons > 0 && recordOf(p).next)
      .map((p) => ({ p, worth: worth(p) }))
      .sort((a, b) => b.worth - a.worth)
      .slice(0, STARTED)
      .map(({ p }) => p),
    untouched: playable
      .filter((p) => p.nb_comparisons === 0)
      .sort((a, b) => (placeOf(a) === placeOf(b) ? b.playlist_id - a.playlist_id : placeOf(a) - placeOf(b))),
  };
}
