import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Icon, type IconName } from "@/design/icon";
import { colors, spring } from "@/design/theme";
import { Words } from "@/design/words";

interface ButtonProps {
  title: string;
  /** Said instead of the title, when it is not enough alone. */
  label?: string;
  onPress: () => void;
  /** `main`: the one thing to do. `white`: the same, over a picture. `calm`: another one. `plain`: without a ground, to leave things as they are. `danger`: what cannot be undone. */
  kind?: "main" | "white" | "calm" | "plain" | "danger";
  /** It starts duels: their sign is before the title. */
  isDuel?: boolean;
  /** Before the title. */
  icon?: IconName;
  isBusy?: boolean;
  isOff?: boolean;
}

const Touch = Animated.createAnimatedComponent(Pressable);

export function Button({ title, label = title, onPress, kind = "main", isDuel = false, icon = isDuel ? "duel" : undefined, isBusy = false, isOff = false }: ButtonProps) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy, disabled: isOff || isBusy }}
      disabled={isOff || isBusy}
      onPress={onPress}
      onPressIn={() => scale.set(withSpring(0.97, spring))}
      onPressOut={() => scale.set(withSpring(1, spring))}
      style={[styles.button, styles[kind], isOff && styles.off, pressed]}
    >
      {isBusy ? (
        <ActivityIndicator color={kind === "white" ? colors.page : colors.text} />
      ) : (
        <>
          {icon && <Icon name={icon} size={22} color={kind === "white" ? colors.page : colors.text} />}
          <Words style={[styles.words, kind === "plain" && styles.quiet, kind === "white" && styles.dark]}>{title}</Words>
        </>
      )}
    </Touch>
  );
}

interface LittleButtonProps extends Pick<ButtonProps, "title" | "label" | "onPress" | "isBusy"> {
  /** `white`: the one thing to do, over a picture. */
  kind?: "main" | "white" | "calm";
  /** Already done: it can only be undone. */
  isQuiet?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Beside what it is about, in a list. */
export function LittleButton({ title, label = title, onPress, kind = "main", isBusy = false, isQuiet = false, style }: LittleButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy }}
      disabled={isBusy}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.little, styles[kind], pressed && styles.pressed, style]}
    >
      <Words maxFontSizeMultiplier={1.2} style={[styles.littleWords, kind === "white" && styles.dark, (isQuiet || isBusy) && kind !== "white" && styles.quietly]}>
        {title}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  little: { minHeight: 40, minWidth: 74, paddingHorizontal: 18, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  littleWords: { fontSize: 15, lineHeight: 20, fontWeight: "600" },
  quietly: { color: colors.quiet },
  pressed: { opacity: 0.6 },
  button: { flexDirection: "row", gap: 9, minHeight: 56, borderRadius: 28, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  main: { backgroundColor: colors.purple },
  white: { backgroundColor: colors.text },
  calm: { backgroundColor: colors.line },
  plain: { minHeight: 48 },
  danger: { backgroundColor: "#8f2f38" },
  off: { opacity: 0.4 },
  words: { flexShrink: 1, textAlign: "center", fontSize: 18, fontWeight: "600" },
  dark: { color: colors.page },
  quiet: { fontSize: 17, color: colors.quiet },
});
