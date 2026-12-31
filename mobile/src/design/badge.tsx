import { StyleSheet, View, type ViewStyle } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

const SIZE = 18;
const DOT = 10;

type Place = Pick<ViewStyle, "top" | "left" | "right">;

/** Something waits for me, on the corner of an icon, someone or skins just won: a dot, with how many from two on. Nothing at zero. `at`: where, on something larger than an icon. What it is on says the number to VoiceOver. */
export function Badge({ count, at }: { count: number; at?: Place }) {
  if (count === 0) return null;
  if (count === 1) return <View pointerEvents="none" style={[styles.dot, at]} />;
  return (
    <View pointerEvents="none" style={[styles.badge, at]}>
      <Words maxFontSizeMultiplier={1} style={styles.count}>
        {count > 9 ? "9+" : count}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: "absolute", top: -2, left: 18, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.waits },
  badge: { position: "absolute", top: -6, left: 14, minWidth: SIZE, height: SIZE, paddingHorizontal: 5, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.waits },
  count: { fontSize: 11.5, lineHeight: 14, fontWeight: "700" },
});
