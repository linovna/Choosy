import type { GroupPage } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cover } from "@/design/cover";
import { useRoom } from "@/design/room";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const GAP = 12;

/** The rankings of a group, a cover each. */
export function RankingWall({ code, rankings }: Pick<GroupPage, "code" | "rankings">) {
  const router = useRouter();
  const size = Math.floor((useRoom() - 2 * SIDE - GAP) / 2);
  return (
    <View style={styles.wall}>
      {rankings.map(({ kind, deezer_id: id, title, picture_big, picture_med, nb_people }) => (
        <Pressable
          key={`${kind} ${id}`}
          accessibilityRole="button"
          accessibilityLabel={t("{title}, by {name}", { title, name: plural(nb_people, "member") })}
          onPress={() => router.push({ pathname: "/group/[code]/[kind]/[id]", params: { code, kind, id } })}
          style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}
        >
          <Cover url={picture_big ?? picture_med} size={size} corner={6} />
          <Words kind="strong" numberOfLines={1} style={styles.title}>{title}</Words>
          <Words kind="small" quiet>{t("By {members}", { members: plural(nb_people, "member") })}</Words>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { flexDirection: "row", flexWrap: "wrap", gap: GAP, rowGap: 20, paddingHorizontal: SIDE },
  title: { paddingTop: 8 },
  pressed: { opacity: 0.6 },
});
