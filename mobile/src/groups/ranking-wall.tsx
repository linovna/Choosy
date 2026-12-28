import type { GroupPodium, GroupRanked } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { useRoom } from "@/design/room";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const GAP = 8;
const COLUMNS = 3;

/** The rankings of a group, a cover each, with the first song. */
export function RankingWall({ code, rankings, podiumOf }: { code: string; rankings: GroupRanked[]; podiumOf: (music: GroupRanked) => GroupPodium | undefined }) {
  const router = useRouter();
  const size = Math.floor((useRoom() - 2 * SIDE - (COLUMNS - 1) * GAP) / COLUMNS);
  return (
    <View style={styles.wall}>
      {rankings.map((music) => {
        const { kind, deezer_id: id, title, picture_big, picture_med, nb_people } = music;
        return (
          <Pressable
            key={`${kind} ${id}`}
            accessibilityRole="button"
            accessibilityLabel={t("{title}, by {name}", { title, name: plural(nb_people, "member") })}
            onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })}
            style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}
          >
            <Cover url={picture_big ?? picture_med} size={size} corner={6} />
            <Words kind="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.title}>{title}</Words>
            <Words kind="small" quiet numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.first}>{firstLine(podiumOf(music))}</Words>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Who wins. It keeps its place until it is known. */
export const firstLine = (podium: GroupPodium | undefined) => (podium?.tracks[0] ? `1. ${podium.tracks[0].title}` : " ");

const styles = StyleSheet.create({
  wall: { flexDirection: "row", flexWrap: "wrap", gap: GAP, rowGap: 18, paddingHorizontal: SIDE },
  title: { fontSize: 13.5, fontWeight: "600", paddingTop: 6 },
  first: { fontSize: 13 },
  pressed: { opacity: 0.6 },
});
