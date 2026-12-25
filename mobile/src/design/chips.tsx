import { Pressable, ScrollView, StyleSheet } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Which part of a wall shows, among many: one at a time, in a line that goes on to the side. */
export function Chips<T extends string>({ among, value, onChange }: { among: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="tablist" contentContainerStyle={styles.line}>
      {among.map((name) => (
        <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: name === value }} onPress={() => onChange(name)} hitSlop={{ top: 4, bottom: 4 }} style={[styles.chip, name === value && styles.on]}>
          <Words maxFontSizeMultiplier={1.2} style={[styles.words, name === value && styles.dark]}>
            {name}
          </Words>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  line: { gap: 8, paddingHorizontal: SIDE },
  chip: { height: 38, borderRadius: 19, paddingHorizontal: 15, justifyContent: "center", backgroundColor: colors.raised },
  on: { backgroundColor: colors.text },
  words: { fontSize: 15, fontWeight: "600" },
  dark: { color: colors.page },
});
