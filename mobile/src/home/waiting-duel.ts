import type { Pair } from "@choosy/shared/api";
import type { LineDuel } from "@choosy/shared/duel-line";
import type { QueryKey } from "@tanstack/react-query";
import { queries } from "@/device/queries";

/** The duel that Home showed, not answered yet: it is there as soon as the app opens again, before the server gives others. */
const keyOf = (playlistId: number): QueryKey => ["waiting-duel", playlistId];

/** The address of a preview does not last: it is asked again. */
const silent = (side: Pair["track_a"]) => ({ ...side, track: { ...side.track, preview_url: null } });

export const waitingDuel = {
  // Built rather than read: what the phone kept is then looked for.
  of: (playlistId: number) => queries.getQueryCache().build<Pair | null, Error, Pair | null, QueryKey>(queries, queries.defaultQueryOptions<Pair | null, Error, Pair | null, Pair | null, QueryKey>({ queryKey: keyOf(playlistId) })).state.data ?? undefined,
  keep: (playlistId: number, duel: LineDuel | undefined) => void queries.setQueryData<Pair | null>(keyOf(playlistId), duel ? { track_a: silent(duel.track_a), track_b: silent(duel.track_b) } : null),
};
