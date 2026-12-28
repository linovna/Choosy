import { t } from "@choosy/shared/i18n";
import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { colors } from "@/design/theme";

/** In ms: before that, what is on screen is up to date before one wonders. */
const LATE = 1500;

/** How large the wheel and its ground are. */
export const TURNING = 38;

/** Whether what is on screen is being asked again, and it takes long. What has nothing to show yet says so in its own place. */
export function useIsLate() {
  const isAsking = useIsFetching({ predicate: (query) => query.isActive() && query.state.data !== undefined }) > 0;
  const [isLate, setLate] = useState(false);
  useEffect(() => {
    if (!isAsking) return;
    const timer = setTimeout(() => setLate(true), LATE);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [isAsking]);
  return isLate;
}

/** What is refreshed by itself: over the page, which does not move for it. */
export const Late = ({ top }: { top: number }) => useIsLate() && <Turning top={top} />;

export function Turning({ top }: { top: number }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(250)} pointerEvents="none" accessible accessibilityLabel={t("Updating")} style={[styles.round, { top }]}>
      <ActivityIndicator size="small" color={colors.text} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  round: { position: "absolute", alignSelf: "center", width: TURNING, height: TURNING, borderRadius: TURNING / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, boxShadow: "0 4px 14px rgba(0, 0, 0, 0.4)" },
});
