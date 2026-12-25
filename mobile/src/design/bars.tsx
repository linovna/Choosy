import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { colors } from "@/design/theme";

/** What says that a song is heard. */
export function Bars({ color = colors.text }: { color?: string }) {
  return (
    <View style={styles.bars} accessible={false}>
      {[0.25, 0.7, 0.45].map((from, i) => (
        <One key={i} from={from} delay={i * 130} color={color} />
      ))}
    </View>
  );
}

function One({ from, delay, color }: { from: number; delay: number; color: string }) {
  const isStill = useReducedMotion();
  const high = useSharedValue(from);
  useEffect(() => {
    if (!isStill) high.set(withDelay(delay, withRepeat(withTiming(from > 0.5 ? 0.25 : 1, { duration: 420, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [isStill, from, delay, high]);
  const moved = useAnimatedStyle(() => ({ height: 15 * high.value }));
  return <Animated.View style={[styles.one, { backgroundColor: color }, moved]} />;
}

const styles = StyleSheet.create({
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 15 },
  one: { width: 3, borderRadius: 2 },
});
