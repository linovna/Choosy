import { t } from "@choosy/shared/i18n";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { GOAL_HEIGHT } from "@/duel/goal";
import { lessons, type Unused } from "@/duel/lessons";
import { HowFar } from "@/duel/strong-tip";

/** In ms: the duels go on meanwhile. */
const STAYS = 8000;

/** Under the card, for a while: something that one has not used for long, or ever. */
export function Reminder({ of }: { of: Unused }) {
  useEffect(() => {
    const timer = setTimeout(lessons.reminded, STAYS);
    return () => clearTimeout(timer);
  }, [of]);
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={styles.tip}>
      {of === "strong" ? (
        <>
          <Said>{t("You like one <b>much better</b>? Swipe further.", { b })}</Said>
          <HowFar />
        </>
      ) : of === "equal" ? (
        <View style={styles.beside}>
          <Icon name="equal" size={20} color={colors.lilac} />
          <Said>{t("<b>Equal</b> is an answer too, when you like them as much.", { b })}</Said>
        </View>
      ) : (
        <Said>{t("<b>Hold a cover</b>: the song goes twice as fast.", { b })}</Said>
      )}
    </Animated.View>
  );
}

const Said = ({ children }: { children: ReactNode }) => (
  <Words kind="small" maxFontSizeMultiplier={1.2} style={styles.words}>
    {children}
  </Words>
);
const b = (words: ReactNode) => <Words kind="small" style={styles.strong}>{words}</Words>;

const styles = StyleSheet.create({
  tip: { position: "absolute", left: 0, right: 0, height: GOAL_HEIGHT, alignItems: "center", justifyContent: "center", gap: 14 },
  beside: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  words: { flexShrink: 1, textAlign: "center", paddingHorizontal: 12 },
  strong: { fontWeight: "700" },
});
