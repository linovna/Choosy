import { Pressable, StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** One thing or the other: both names show, the one that is shown is lit. */
export function Halves<T extends string>({ among, value, onChange }: { among: Record<T, string>; value: T; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.halves}>
      {(Object.entries(among) as [T, string][]).map(([key, label]) => (
        <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: key === value }} onPress={() => onChange(key)} hitSlop={{ top: 4, bottom: 4 }} style={[styles.half, key === value && styles.on]}>
          <Words maxFontSizeMultiplier={1.2} style={[styles.words, key !== value && styles.quiet]}>
            {label}
          </Words>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  halves: { flexDirection: "row", marginHorizontal: SIDE, padding: 3, borderRadius: 21, backgroundColor: colors.card },
  half: { flex: 1, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: colors.raised },
  words: { fontSize: 16, fontWeight: "600" },
  quiet: { color: colors.quiet },
});
