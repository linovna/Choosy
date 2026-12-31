import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from "react-native-reanimated";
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

const styles = StyleSheet.create({
  bars: { flexDirection: "row", gap: 3, height: HIGH, overflow: "hidden" },
  one: { width: 3, height: HIGH, borderRadius: 2 },
});
