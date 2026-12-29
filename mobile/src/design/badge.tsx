import { StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

const SIZE = 18;
const DOT = 10;

/** Someone waits for me, on the corner of an icon: a dot, with how many from two on. Nothing at zero. What it is on says the number to VoiceOver. */
export function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  if (count === 1) return <View pointerEvents="none" style={styles.dot} />;
  return (
    <View pointerEvents="none" style={styles.badge}>
      <Words maxFontSizeMultiplier={1} style={styles.count}>
        {count > 9 ? "9+" : count}
      </Words>
    </View>
  );
}

/** Something to discover, and nobody waits: another colour, never a number. */
export const NewDot = () => <View pointerEvents="none" style={[styles.dot, styles.new]} />;

const styles = StyleSheet.create({
  dot: { position: "absolute", top: -2, left: 18, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.waits },
  new: { backgroundColor: colors.purple },
  badge: { position: "absolute", top: -6, left: 14, minWidth: SIZE, height: SIZE, paddingHorizontal: 5, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.waits },
  count: { fontSize: 11.5, lineHeight: 14, fontWeight: "700" },
});
