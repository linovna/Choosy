/** The server starts a new session after this long: the playlist can be suggested again. */
const REST_MS = 60 * 60 * 1000;
/** When each playlist had its dose, so that nothing suggests it again at once. Forgotten when the page is reloaded. */
const doneAt = new Map<number, number>();

export const doses = {
  done: (playlistId: number) => void doneAt.set(playlistId, Date.now()),
  isResting: (playlistId: number) => Date.now() - (doneAt.get(playlistId) ?? -Infinity) <= REST_MS,
};
