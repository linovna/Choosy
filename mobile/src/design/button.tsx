import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { colors, spring } from "@/design/theme";
import { Words } from "@/design/words";

interface ButtonProps {
  title: string;
  onPress: () => void;
  /** `main`: the one thing to do. `white`: the same, over a picture. `calm`: another one. `plain`: without a ground, to leave things as they are. `danger`: what cannot be undone. */
  kind?: "main" | "white" | "calm" | "plain" | "danger";
  isBusy?: boolean;
  isOff?: boolean;
}

const Touch = Animated.createAnimatedComponent(Pressable);

export function Button({ title, onPress, kind = "main", isBusy = false, isOff = false }: ButtonProps) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: isBusy, disabled: isOff || isBusy }}
      disabled={isOff || isBusy}
      onPress={onPress}
      onPressIn={() => scale.set(withSpring(0.97, spring))}
      onPressOut={() => scale.set(withSpring(1, spring))}
      style={[styles.button, styles[kind], isOff && styles.off, pressed]}
    >
      {isBusy ? <ActivityIndicator color={kind === "white" ? colors.page : colors.text} /> : <Words style={[styles.words, kind === "plain" && styles.quiet, kind === "white" && styles.dark]}>{title}</Words>}
    </Touch>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  main: { backgroundColor: colors.purple },
  white: { backgroundColor: colors.text },
  calm: { backgroundColor: colors.line },
  plain: { minHeight: 48 },
  danger: { backgroundColor: "#8f2f38" },
  off: { opacity: 0.4 },
  words: { fontSize: 18, fontWeight: "600" },
  dark: { color: colors.page },
  quiet: { fontSize: 17, color: colors.quiet },
});
