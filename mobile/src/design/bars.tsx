import type { PlayerState } from "@choosy/shared/player";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { onClock, swing } from "@/design/clock";
import { colors } from "@/design/theme";

const HIGH = 15;

/** What says that a song is heard. */
export function Bars({ color = colors.text }: { color?: string }) {
  const isStill = useReducedMotion();
  const ms = useSharedValue(0);
  useEffect(() => (isStill ? undefined : onClock((now) => ms.set(now))), [isStill, ms]);
  return (
    <View style={styles.bars} accessible={false}>
      {[0.25, 0.7, 0.45].map((from, i) => (
        <One key={i} from={from} delay={i * 130} color={color} ms={ms} />
      ))}
    </View>
  );
}

function One({ from, delay, color, ms }: { from: number; delay: number; color: string; ms: SharedValue<number> }) {
  // Moved behind the edge of its place, not made shorter: a height would lay the screen out again at each drawing.
  const moved = useAnimatedStyle(() => {
    const high = from + ((from > 0.5 ? 0.25 : 1) - from) * swing(ms.value - delay, 420);
    return { transform: [{ translateY: HIGH * (1 - high) }] };
  });
  return <Animated.View style={[styles.one, { backgroundColor: color }, moved]} />;
}

/** In ms: a song that starts at once is not announced. */
const LATE = 400;

/** Whether a song that was asked for is taking its time. */
export function useIsLate(status: PlayerState["status"]) {
  const isLoading = status === "loading";
  const [isLate, setLate] = useState(false);
  if (!isLoading && isLate) setLate(false);
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => setLate(true), LATE);
    return () => clearTimeout(timer);
  }, [isLoading]);
  return isLoading && isLate;
}

/** Where a song is: `instead`, or nothing, until there is something to say, three dots while it is awaited, the bars once it is heard. */
export function Sounding({ status, color, instead = null }: { status: PlayerState["status"]; color?: string; instead?: ReactNode }) {
  const isLate = useIsLate(status);
  return status === "playing" ? <Bars color={color} /> : isLate ? <Dots color={color} /> : instead;
}

/** The bars before they rise. */
export function Dots({ color = colors.text }: { color?: string }) {
  return (
    <View style={[styles.bars, styles.dots]} accessible={false} testID="awaited">
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 180} color={color} />
      ))}
    </View>
  );
}

function Dot({ delay, color }: { delay: number; color: string }) {
  const isStill = useReducedMotion();
  const light = useSharedValue(isStill ? 0.7 : 0.3);
  useEffect(() => {
    if (!isStill) light.set(withDelay(delay, withRepeat(withTiming(1, { duration: 480, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [isStill, delay, light]);
  const lit = useAnimatedStyle(() => ({ opacity: light.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, lit]} />;
}

const styles = StyleSheet.create({
  bars: { flexDirection: "row", gap: 3, height: HIGH, overflow: "hidden" },
  one: { width: 3, height: HIGH, borderRadius: 2 },
  dots: { alignItems: "center" },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
