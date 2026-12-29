import { Pressable, StyleSheet } from "react-native";
import { Icon, type IconName } from "@/design/icon";
import { colors } from "@/design/theme";

interface RoundProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** `main`: the one that says yes. `bare`: without a ground, so that the others call first: a no, or what is already done. */
  kind?: "main" | "calm" | "bare";
  isBusy?: boolean;
}

/** An answer in one sign, in a list where words would take the whole line. */
export function Round({ icon, label, onPress, kind = "calm", isBusy = false }: RoundProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy }}
      disabled={isBusy}
      onPress={onPress}
      style={({ pressed }) => [styles.round, styles[kind], (pressed || isBusy) && styles.pale]}
    >
      <Icon name={icon} size={kind === "bare" ? 23 : 21} color={kind === "bare" ? colors.quiet : colors.text} />
    </Pressable>
  );
}

/** Puts away what is beside it: small to the eye, not to the finger. */
export function Cross({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress} style={({ pressed }) => [styles.cross, pressed && styles.pale]}>
      <Icon name="cross" size={18} color={colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  calm: { backgroundColor: colors.line },
  bare: {},
  main: { backgroundColor: colors.purple },
  pale: { opacity: 0.5 },
  cross: { width: 26, height: 26, alignItems: "center", justifyContent: "center" },
});
