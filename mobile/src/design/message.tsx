import { useEffect, useSyncExternalStore } from "react";
import { AccessibilityInfo, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { Above } from "@/design/above";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";

/** Long enough to be read, in ms. */
const SHOWN = 2600;

let current: { words: string } | null = null;
const listeners = new Set<() => void>();
const show = (next: typeof current) => {
  current = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Says something at the bottom of the screen, wherever one is, then goes. */
export function say(words: string) {
  show({ words });
  AccessibilityInfo.announceForAccessibility(words);
}

/** Where the messages are, once, over everything. */
export function Messages() {
  const message = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => show(null), SHOWN);
    return () => clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  return (
    <Above>
      <Animated.View key={message.words} pointerEvents="none" entering={FadeInDown.duration(280).easing(soft)} exiting={FadeOutDown.duration(180)} style={styles.message}>
        <Words style={styles.words}>{message.words}</Words>
      </Animated.View>
    </Above>
  );
}

const styles = StyleSheet.create({
  message: { maxWidth: "86%", paddingVertical: 11, paddingHorizontal: 18, borderRadius: 22, backgroundColor: colors.message },
  words: { fontSize: 15, lineHeight: 20, textAlign: "center" },
});
