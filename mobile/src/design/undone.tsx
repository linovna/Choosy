import { t } from "@choosy/shared/i18n";
import { useEffect, useSyncExternalStore } from "react";
import { AccessibilityInfo, Pressable, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";

/** Long enough to change one's mind, in ms. */
const SHOWN = 5000;

let current: { words: string; undo: () => void } | null = null;
const listeners = new Set<() => void>();
const show = (next: typeof current) => {
  current = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Says what was just done, with the way to undo it, instead of asking before. */
export function offerUndo(words: string, undo: () => void) {
  show({ words, undo });
  AccessibilityInfo.announceForAccessibility(words);
}

/** No longer offered: it did not work. */
export const forgetUndo = () => show(null);

/** Where it shows, once, over everything, in the place of the messages. */
export function Undoing() {
  const offer = useSyncExternalStore(subscribe, () => current);
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(() => show(null), SHOWN);
    return () => clearTimeout(timer);
  }, [offer]);
  if (!offer) return null;
  return (
    <Animated.View entering={FadeInDown.duration(280).easing(soft)} exiting={FadeOutDown.duration(180)} style={[styles.offer, { bottom: bottom + 78 }]}>
      <Words style={styles.words}>{offer.words}</Words>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => {
          show(null);
          offer.undo();
        }}
        style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
      >
        <Words style={[styles.words, styles.strong]}>{t("Undo")}</Words>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  offer: { position: "absolute", alignSelf: "center", maxWidth: "92%", flexDirection: "row", alignItems: "center", paddingLeft: 18, borderRadius: 22, backgroundColor: colors.message },
  words: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
  undo: { minHeight: 44, justifyContent: "center", paddingHorizontal: 18 },
  strong: { fontWeight: "700", color: colors.heard },
  pressed: { opacity: 0.6 },
});
