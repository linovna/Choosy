import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BAR, colors } from "@/design/theme";

/** In ms: before that, what is on screen is up to date before one wonders. */
const LATE = 1500;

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

/** Just above the bar of the pages: nothing on the page moves for it. */
export function Late() {
  const { bottom } = useSafeAreaInsets();
  if (!useIsLate()) return null;
  return <Turning bottom={Math.max(BAR.bottom, bottom - 12) + BAR.height + 12} />;
}

export function Turning({ bottom }: { bottom: number }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(250)} pointerEvents="none" accessible accessibilityLabel="Updating" style={[styles.round, { bottom }]}>
      <ActivityIndicator size="small" color={colors.text} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  round: { position: "absolute", alignSelf: "center", width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, boxShadow: "0 4px 14px rgba(0, 0, 0, 0.4)" },
});
