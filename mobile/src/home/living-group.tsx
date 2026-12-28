import type { ActiveGroup } from "@choosy/shared/api";
import { playedLately } from "@choosy/shared/home-today";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Circle, Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { Part, Tile } from "@/design/part";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** The ranking of a group that lives: what changed the most in a week, and who played. */
export function LivingGroup({ group: { code, name, people, music, moves, players } }: { group: ActiveGroup }) {
  const router = useRouter();
  const { kind, deezer_id: id, title } = music;
  return (
    <Part title={name} before={<Circle people={people} size={34} />} note={title}>
      <Tile url={music.picture_med} accessibilityLabel={t("The ranking of {title}", { title })} onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })} style={styles.tile}>
        {moves.map(({ track, place, moved }) => (
          <View key={track.track_id} style={styles.song}>
            <Words kind="heading" maxFontSizeMultiplier={1.1} style={styles.place}>
              {place}
            </Words>
            <Words kind="strong" numberOfLines={1} style={styles.grows}>
              {track.title}
            </Words>
            <Moved by={moved} />
          </View>
        ))}
        <View style={styles.who}>
          <Faces people={players.slice(0, 3)} size={28} around="#17141d" />
          <Words kind="small" numberOfLines={1} style={styles.grows}>
            {playedLately(players)}
          </Words>
        </View>
      </Tile>
    </Part>
  );
}

function Moved({ by }: { by: number }) {
  if (by === 0) return null;
  const color = by > 0 ? colors.rose : colors.fell;
  return (
    <View style={styles.moved}>
      <Icon name={by > 0 ? "rose" : "fell"} size={15} color={color} width={2.6} />
      <Words kind="small" style={{ color, fontWeight: "700" }}>
        {Math.abs(by)}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { paddingTop: 10, paddingBottom: 16, paddingHorizontal: 18 },
  song: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56 },
  place: { width: 32, fontSize: 24, lineHeight: 32 },
  grows: { flex: 1, minWidth: 0 },
  moved: { flexDirection: "row", alignItems: "center", gap: 3 },
  who: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 8 },
});
