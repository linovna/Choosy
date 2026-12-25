import type { ProfilePlaylist } from "@choosy/shared/api";
import { recordOf } from "@choosy/shared/ranking";
import { skinOf } from "@choosy/shared/trophies/skins";
import { Pressable, StyleSheet, View } from "react-native";
import { useRoom } from "@/design/room";
import { Cover } from "@/design/cover";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { nameOf } from "@/records/names";
import { Record } from "@/records/record";

const GAP = 10;

export type Ranked = Pick<ProfilePlaylist, "playlist_id" | "title" | "picture_med" | "picture_big" | "record_skin" | "nb_rounds" | "record_progress" | "nb_comparisons">;

const RAREST_FIRST = ["diamond", "platinum", "gold"];
const rankOf = (ranked: Ranked) => RAREST_FIRST.indexOf(recordOf(ranked).record ?? "");
/** The rankings that earned a record: the rarest first, then those that took the most duels. */
export const recordsAmong = <T extends Ranked>(all: T[]): T[] =>
  all.filter((p) => recordOf(p).record).sort((a, b) => rankOf(a) - rankOf(b) || b.nb_comparisons - a.nb_comparisons);

/** Records, each hung on its cover, three in a row: the skin says what was won, the cover on what. `skin`: the one their owner wears. */
export function Wall({ all, skin, onOpen }: { all: Ranked[]; skin: string | null | undefined; onOpen: (ranked: Ranked) => void }) {
  const width = useRoom();
  const size = Math.floor((width - 2 * SIDE - 2 * GAP) / 3);
  return (
    <View style={styles.wall}>
      {all.map((ranked) => {
        const { record } = recordOf(ranked);
        const { playlist_id: id, title, picture_med, picture_big, record_skin } = ranked;
        return (
          record && (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${title}, ${record}`} onPress={() => onOpen(ranked)} style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}>
              <Cover url={picture_big ?? picture_med} size={size} corner={6} />
              <View style={[styles.record, { marginTop: 24 - size * 0.62 }]}>
                <Record record={record} skin={skinOf(record_skin ?? skin)} ranking={id} size={size * 0.62} />
              </View>
              <Words numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.title}>
                {title}
              </Words>
              <Words quiet maxFontSizeMultiplier={1.2} style={styles.metal}>
                {nameOf(record)}
              </Words>
            </Pressable>
          )
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: 14, paddingHorizontal: SIDE },
  pressed: { transform: [{ scale: 0.95 }] },
  record: { alignSelf: "center", filter: "drop-shadow(0 5px 9px rgba(0, 0, 0, 0.6))" },
  title: { paddingTop: 5, fontSize: 13.5, lineHeight: 18, fontWeight: "600", textAlign: "center" },
  metal: { fontSize: 13.5, lineHeight: 17, textAlign: "center" },
});
