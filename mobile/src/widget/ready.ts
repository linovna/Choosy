import type { Pair } from "@choosy/shared/api";
import kept from "expo-sqlite/kv-store";
import { outbox } from "@/device/outbox";
import { pairText } from "@/widget/shown";

const KEY = "widget-duels";

/** The duels that the widget shows, whole: one of them opens at once in the app, even without the network. */
interface Ready {
  playlistId: number;
  pairs: Pair[];
}

function read(): Ready | null {
  try {
    return JSON.parse(kept.getItemSync(KEY) ?? "null") as Ready | null;
  } catch {
    return null;
  }
}

const isOf = (a: number, b: number) => (pair: Pair) => pairText(pair) === `${a}-${b}` || pairText(pair) === `${b}-${a}`;

export const ready = {
  /** Those of a ranking that nobody has answered since. */
  of: (playlistId: number): Pair[] => {
    const found = read();
    if (found?.playlistId !== playlistId) return [];
    const leaving = outbox.answersTo({ playlist_id: playlistId });
    return found.pairs.filter((pair) => !leaving.some((answer) => isOf(answer.track_a_id, answer.track_b_id)(pair)));
  },
  keep: (playlistId: number, pairs: Pair[]) => kept.setItemSync(KEY, JSON.stringify({ playlistId, pairs } satisfies Ready)),
  clear: () => kept.setItemSync(KEY, "null"),
};

outbox.subscribe({
  saved: (_, __, { to, track_a_id, track_b_id }) => {
    const found = read();
    if (!found || to === "final" || to.playlist_id !== found.playlistId || !found.pairs.some(isOf(track_a_id, track_b_id))) return;
    ready.keep(found.playlistId, found.pairs.filter((pair) => !isOf(track_a_id, track_b_id)(pair)));
  },
});
