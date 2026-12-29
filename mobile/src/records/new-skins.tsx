import { areEyes } from "@choosy/shared/eyes/names";
import { kindOfNew, sayNewSkins, useNewSkins } from "@choosy/shared/wardrobe";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { SkinPicture } from "@/records/skins";

/** What was won, three at most, each a little over the one before. */
export function SkinPictures({ names, size }: { names: string[]; size: number }) {
  return (
    <View style={styles.several}>
      {names.slice(0, 3).map((name, i) => (
        <View key={name} style={i > 0 && { marginLeft: -size * 0.3 }}>
          <SkinPicture name={name} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Opens my skins where those just won are. */
export function useOpenNew() {
  const router = useRouter();
  return (names: string[]) => router.push({ pathname: "/skins", params: { kind: kindOfNew(names) } });
}

/** Tells that skins were won, where one stops playing. `beforeEyes`: the eyes have their own moment just after. */
export function NewSkins({ beforeEyes }: { beforeEyes?: boolean }) {
  const { names: all } = useNewSkins();
  const open = useOpenNew();
  const names = beforeEyes ? all.filter((name) => !areEyes(name)) : all;
  if (names.length === 0) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => open(names)} hitSlop={6} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <SkinPictures names={names} size={26} />
      <Words kind="small" style={styles.words}>
        {sayNewSkins(names)}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  several: { flexDirection: "row", alignItems: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, paddingVertical: 7, paddingLeft: 10, paddingRight: 16, borderRadius: 99, backgroundColor: "rgba(162, 56, 255, 0.2)" },
  pressed: { opacity: 0.6 },
  words: { color: colors.lilac, fontWeight: "600" },
});
