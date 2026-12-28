import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** In a sheet, a few other ways to do the same thing, side by side. */
export const Ways = ({ children }: { children: ReactNode }) => <View style={styles.ways}>{children}</View>;

export function Way({ icon, title, onPress, isOff = false }: { icon: IconName; title: string; onPress: () => void; isOff?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: isOff }} disabled={isOff} onPress={onPress} style={({ pressed }) => [styles.way, (pressed || isOff) && styles.pale]}>
      <View style={styles.round}>
        <Icon name={icon} />
      </View>
      <Words kind="small" maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {title}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ways: { flexDirection: "row", justifyContent: "space-around" },
  way: { minWidth: 76, alignItems: "center", gap: 7 },
  round: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.line },
  pale: { opacity: 0.45 },
});
