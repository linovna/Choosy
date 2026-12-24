import type { Playlist, Suggestions } from "@choosy/shared/api";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";

const DAY_MS = 86_400_000;
/** The first one, then those next to it. */
const STARTED = 5;

/**
 * My rankings, sorted into what to do next. `started`: to go on with, those close to a record and played lately first;
 * any without a record goes before one that only has a better record to earn, and one that just had its dose waits.
 * `untouched`: to start, as the server sorts them, then the latest import.
 */
export function nextUp(playlists: Playlist[], toStart: Suggestions["to_start"], isResting: (id: number) => boolean, now = Date.now()) {
  const playable = playlists.filter((p) => p.nb_tracks >= 2);
  const worth = (p: Playlist) => {
    const { record } = recordOf(p);
    const days = p.last_duel_at ? Math.max(0, now - Date.parse(p.last_duel_at)) / DAY_MS : Infinity;
    return (record ? 0 : 2) + 1 / (1 + duelsLeft(p) / 15) + 1 / (1 + days / 7) - (isResting(p.playlist_id) ? 10 : 0);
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
