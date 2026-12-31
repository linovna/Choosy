import { t } from "@choosy/shared/i18n";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOut, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BAR, colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { lessons } from "@/duel/lessons";

/** In ms: one first looks at the page, then has the time to read. */
const AFTER = 2500;
const STAYS = 5000;

/** Told once to someone new who comes back from their first duels, unless a finger found it before: a swipe goes from one page to the next. */
export function PagesHint({ onNudge }: { onNudge: () => void }) {
  const isFocused = useIsFocused();
  const isStill = useReducedMotion();
  const { bottom } = useSafeAreaInsets();
  const [isTold, setTold] = useState(false);
  const nudge = useRef(onNudge);
  useEffect(() => {
    nudge.current = isStill ? () => undefined : onNudge;
  }, [isStill, onNudge]);
  useEffect(() => {
    if (!isFocused) return;
    const timer = setTimeout(() => {
      if (!lessons.arePagesToTell()) return;
      lessons.pagesKnown();
      setTold(true);
      nudge.current();
    }, AFTER);
    return () => clearTimeout(timer);
  }, [isFocused]);
  useEffect(() => {
    if (!isTold) return;
    AccessibilityInfo.announceForAccessibility(t("Swipe to the side to change page"));
    const timer = setTimeout(() => setTold(false), STAYS);
    return () => clearTimeout(timer);
  }, [isTold]);
  if (!isTold) return null;
  return (
    <Animated.View pointerEvents="none" entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={[styles.hint, { bottom: Math.max(BAR.bottom, bottom - 12) + BAR.height + 12 }]}>
      <Words kind="small" style={styles.words}>
        {t("Swipe to the side to change page")}
      </Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hint: { position: "absolute", alignSelf: "center", paddingVertical: 11, paddingHorizontal: 18, borderRadius: 22, backgroundColor: colors.text },
  words: { color: colors.page, fontWeight: "500" },
});
