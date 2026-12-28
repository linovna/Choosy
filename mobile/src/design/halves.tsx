import { t } from "@choosy/shared/i18n";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** One thing or the other: both names show, the one that is shown is lit. `fresh`: those with something new, which a dot says. */
export function Halves<T extends string>({ among, value, fresh, onChange }: { among: Record<T, string>; value: T; fresh?: T[]; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.halves}>
      {(Object.entries(among) as [T, string][]).map(([key, label]) => (
        <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: key === value }} accessibilityValue={fresh?.includes(key) ? { text: t("New") } : undefined} onPress={() => onChange(key)} hitSlop={{ top: 4, bottom: 4 }} style={[styles.half, key === value && styles.on]}>
          <Words maxFontSizeMultiplier={1.2} style={[styles.words, key !== value && styles.quiet]}>
            {label}
          </Words>
          {fresh?.includes(key) && <View style={styles.dot} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  halves: { flexDirection: "row", marginHorizontal: SIDE, padding: 3, borderRadius: 21, backgroundColor: colors.card },
  half: { flex: 1, height: 36, borderRadius: 18, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.purple },
  on: { backgroundColor: colors.raised },
  words: { fontSize: 16, fontWeight: "600" },
  quiet: { color: colors.quiet },
});
