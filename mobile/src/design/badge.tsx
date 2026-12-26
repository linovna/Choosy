import { StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

const SIZE = 18;

/** Someone waits for me: how many, on the corner of an icon. Nothing at zero. What it is on says the number to VoiceOver. */
export function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <View pointerEvents="none" style={styles.badge}>
      <Words maxFontSizeMultiplier={1} style={styles.count}>
        {count > 9 ? "9+" : count}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: "absolute", top: -6, left: 14, minWidth: SIZE, height: SIZE, paddingHorizontal: 5, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.waits },
  count: { fontSize: 11.5, lineHeight: 14, fontWeight: "700" },
});
