import type { Playlist, RecordName } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";

export const nameOf = (record: RecordName) => record[0]!.toUpperCase() + record.slice(1);

/** Where a ranking is, in a few words: "12 duels to gold". */
export function stateOf(playlist: Playlist): string {
  const { next } = recordOf(playlist);
  if (playlist.nb_comparisons === 0) return "Not started";
  return next ? `${plural(duelsLeft(playlist), "duel")} to ${next.name}` : "Diamond, the highest one";
}
