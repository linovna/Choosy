import type { MixKind } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { MIXES, type MixOffer } from "@choosy/shared/mix";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useRoom } from "@/design/room";
import { Four } from "@/design/four";
import { Icon } from "@/design/icon";
import { Part, Pill, Shelf, Tile } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

export const SHELF_COVER = 150;

/** A few duels from several rankings. */
export function Mixes({ mixes }: { mixes: MixOffer[] }) {
  const router = useRouter();
  const width = useRoom();
  const [first] = mixes;
  // Two of them fill the width together.
  const size = mixes.length === 2 ? (width - 2 * SIDE - 14) / 2 : SHELF_COVER;
  if (!first) return null;
  const play = (kind: MixKind) => router.push({ pathname: "/mix", params: { kind } });
  return (
    <Part title={t("Mix")}>
      {mixes.length === 1 ? (
        <Tile url={first.music[0]?.picture_med} onPress={() => play(first.kind)} style={styles.tile}>
          <Four music={first.music} size={114} />
          <View style={styles.beside}>
            <Words>{t("Duels from all your music, one after the other")}</Words>
            <Pill title={t("Start")} />
          </View>
        </Tile>
      ) : (
        <Shelf>
          {mixes.map(({ kind, music }) => (
            <Pressable key={kind} accessibilityRole="button" onPress={() => play(kind)} style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}>
              <View>
                <Four music={music} size={size} />
                <View style={styles.sign}>
                  <Icon name="shuffle" size={19} color={colors.page} />
                </View>
              </View>
              <Words kind="strong" style={styles.name}>
                {t(MIXES[kind].name)}
              </Words>
              <Words kind="small" quiet>
                {t(MIXES[kind].about)}
              </Words>
            </Pressable>
          ))}
        </Shelf>
      )}
    </Part>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: "row", alignItems: "center", gap: 20, padding: 18 },
  beside: { flex: 1, minWidth: 0, gap: 12 },
  pressed: { opacity: 0.6 },
  sign: { position: "absolute", right: 8, bottom: 8, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.text },
  name: { fontSize: 16, lineHeight: 20, paddingTop: 9 },
});
