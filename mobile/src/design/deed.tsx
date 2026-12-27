import { Pressable, StyleSheet } from "react-native";
import { Icon, type IconName } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** In a sheet, one of the things that can be done. */
export function Deed({ icon, title, onPress, isDangerous = false }: { icon: IconName; title: string; onPress: () => void; isDangerous?: boolean }) {
  const color = isDangerous ? colors.danger : colors.text;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.deed, pressed && styles.pressed]}>
      <Icon name={icon} size={24} color={color} />
      <Words style={{ color }}>{title}</Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  deed: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: SIDE, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  pressed: { backgroundColor: "rgba(255, 255, 255, 0.06)" },
});
