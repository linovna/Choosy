import type { Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";
import { StyleSheet, View } from "react-native";
import { Bar } from "@/design/progress";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Begun, and without a record yet. */
export const isSketch = (playlist: Playlist) => playlist.nb_comparisons > 0 && !recordOf(playlist).record;

/** On a ranking of mine without a record yet: its order will still move, and what settles it. */
export function Sketch({ playlist }: { playlist: Playlist }) {
  const { record, next, progress } = recordOf(playlist);
  if (!isSketch(playlist) || !next) return null;
  return (
    <View style={styles.sketch} accessible>
      <Words kind="strong">{t("Only a first sketch")}</Words>
      <Words kind="small" quiet>
        {t("The order still moves a lot: each duel makes it more precise. {duels} to {record}.", { duels: plural(duelsLeft(playlist), "duel"), record: goalOf(next.name) })}
      </Words>
      <Bar record={record} done={Math.max(0.03, progress)} />
    </View>
  );
}

const styles = StyleSheet.create({
  sketch: { gap: 6, marginHorizontal: SIDE, marginBottom: 22, padding: 16, borderRadius: 20, backgroundColor: colors.card },
});
