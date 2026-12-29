import type { Playlist } from "./api";
import { RULES } from "./rules";

/** The server starts a new session after this long: the playlist can be suggested again. */
const REST_MS = 60 * 60 * 1000;
/** When each playlist had its dose, so that nothing suggests it again at once. Forgotten when the page is reloaded. */
const doneAt = new Map<number, number>();

export const doses = {
  done: (playlistId: number) => void doneAt.set(playlistId, Date.now()),
  isResting: (playlistId: number) => Date.now() - (doneAt.get(playlistId) ?? -Infinity) <= REST_MS,
};

/**
 * Whether the pause of this ranking ends the very first set of duels of someone, which is short. What was ranked then does not rest: it has
 * only begun.
 */
export const isFirstSet = (playlist: Playlist, playlists: Playlist[]) =>
  playlist.nb_comparisons <= RULES.FIRST_SET_DUELS && playlists.every((p) => p.playlist_id === playlist.playlist_id || p.nb_comparisons < RULES.FIRST_SET_DUELS);
