import type { Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";

export { nameOf } from "@choosy/shared/record-names";

/** Where a ranking is, in a few words: "12 duels to gold". */
export function stateOf(playlist: Playlist): string {
  const { next } = recordOf(playlist);
  if (playlist.nb_comparisons === 0) return t("Not started");
  return next ? t("{duels} to {record}", { duels: plural(duelsLeft(playlist), "duel"), record: goalOf(next.name) }) : t("Diamond, the highest one");
}
