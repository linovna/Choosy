import { t } from "@choosy/shared/i18n";
import kept from "expo-sqlite/kv-store";
import { useEffect, useSyncExternalStore } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { CHOOSE, STRONG } from "@/duel/card";
import { GOAL_HEIGHT } from "@/duel/goal";
import { lessons } from "@/duel/lessons";

/** How many times it was said, on this phone. */
const TOLD = "strong-told";
const MOST = 3;
/** In ms: the duels go on meanwhile. */
const STAYS = 8000;

let isDue = false;
const listeners = new Set<() => void>();
function setDue(due: boolean) {
  isDue = due;
  listeners.forEach((listener) => listener());
}

export const strongTip = {
  /** One more "much better". When something was just explained, it waits for another one. */
  played() {
    const times = Number(kept.getItemSync(TOLD) ?? 0);
    if (times >= MOST || !lessons.hasRoom()) return;
    kept.setItemSync(TOLD, String(times + 1));
    lessons.told();
    setDue(true);
  },
  /** Already learnt in the practice duels. */
  known: () => kept.setItemSync(TOLD, String(MOST)),
};

/** Whether what "much better" does is to be said now. */
export const useStrongTip = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => isDue,
  );

const TRACK = 210;
const DOT = 14;
/** Where the finger is on the line, for a swipe this long. */
const at = (points: number) => (points / STRONG) * (TRACK - DOT);

/** Under the card, for a while: what "much better" is, and how to do it, or not. */
export function StrongTip() {
  useEffect(() => {
    const timer = setTimeout(() => setDue(false), STAYS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={styles.tip}>
      <Words kind="small" maxFontSizeMultiplier={1.2} style={styles.words}>
        {t("A long swipe puts this song far above the other. If you only like it a little more, swipe less far.")}
      </Words>
      <HowFar />
    </Animated.View>
  );
}

/** A finger that goes as far as "This one", then as far as "Much better". */
export function HowFar() {
  const isStill = useReducedMotion();
  const x = useSharedValue(isStill ? at(STRONG) : 0);
  useEffect(() => {
    if (isStill) return;
    const to = (points: number) => withTiming(at(points), { duration: 550, easing: soft });
    x.set(withRepeat(withSequence(withDelay(300, to(CHOOSE)), withDelay(500, to(STRONG)), withDelay(900, withTiming(0, { duration: 0 }))), -1));
  }, [isStill, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.track} />
      <View style={[styles.mark, { left: at(CHOOSE) + DOT / 2 - 1 }]} />
      <Animated.View style={[styles.dot, moved]} />
      <Words maxFontSizeMultiplier={1} style={[styles.name, { left: at(CHOOSE) + DOT / 2 - 50 }]}>
        {t("This one")}
      </Words>
      <Words maxFontSizeMultiplier={1} style={[styles.name, styles.strong, { left: at(STRONG) + DOT / 2 - 50 }]}>
        {t("Much better")}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { position: "absolute", left: 0, right: 0, height: GOAL_HEIGHT, alignItems: "center", justifyContent: "center", gap: 14 },
  words: { textAlign: "center", paddingHorizontal: 12 },
  line: { width: TRACK, height: 36 },
  track: { position: "absolute", top: DOT / 2 - 2, left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: colors.empty },
  mark: { position: "absolute", top: DOT / 2 - 5, width: 2, height: 10, borderRadius: 1, backgroundColor: colors.quiet },
  dot: { position: "absolute", top: 0, left: 0, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.lilac },
  name: { position: "absolute", top: DOT + 5, width: 100, textAlign: "center", fontSize: 12.5, lineHeight: 16, fontWeight: "600", color: colors.quiet },
  strong: { color: colors.text },
});
