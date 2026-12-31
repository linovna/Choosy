import { Canvas } from "@shopify/react-native-skia";
import { useEffect, useMemo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useRoom } from "@/design/room";
import { SIDE } from "@/design/theme";

export const PLOT_HEIGHT = 180;
/** A finger may rest before it leaves, in ms: it is still a touch. */
const HELD = 5000;
/** Around the drawing, for a thick line or a dot at its edge. */
export const EDGE = 8;

export const usePlotWidth = () => useRoom() - 2 * SIDE;

interface PlotProps {
  /** Said to someone who does not see it. The list under it says the same thing. */
  label: string;
  /** Where the finger can stop, from 0 to 1, in order. */
  stops: number[];
  /** Where the line is: it stays there once the finger has left. Null: nowhere. */
  at: number | null;
  /** The stop under the finger. It has to stay the same function. */
  onStop: (stop: number) => void;
  /** Drawn with Skia, from `EDGE`. */
  children: ReactNode;
}

/** A chart that a finger goes along, or touches: the list under it follows, and stays there. */
export function Plot({ label, stops, at: asked, onStop, children }: PlotProps) {
  const width = usePlotWidth();
  const at = useSharedValue(-1);
  useEffect(() => {
    if (asked === null) at.set(-1);
  }, [asked, at]);
  const gesture = useMemo(() => {
    const follow = (x: number) => {
      "worklet";
      const share = Math.max(0, Math.min(1, x / width));
      let best = 0;
      for (let i = 1; i < stops.length; i++) if (Math.abs(stops[i]! - share) < Math.abs(stops[best]! - share)) best = i;
      if (best === at.get()) return;
      at.set(best);
      scheduleOnRN(onStop, best);
    };
    return Gesture.Race(
      Gesture.Pan()
        // Before the swipe that goes back; a finger that goes up or down scrolls the page, and moves nothing here.
        .activeOffsetX([-4, 4])
        .failOffsetY([-12, 12])
        .onStart(({ x }) => follow(x))
        .onUpdate(({ x }) => follow(x)),
      Gesture.Tap()
        .maxDuration(HELD)
        .onEnd(({ x }) => follow(x)),
    );
  }, [width, stops, onStop, at]);
  const cursor = useAnimatedStyle(() => ({ opacity: at.value < 0 ? 0 : 1, transform: [{ translateX: (stops[at.value] ?? 0) * width - 0.75 }] }));
  return (
    <GestureDetector gesture={gesture}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} collapsable={false} style={styles.plot}>
        <Canvas style={{ width: width + 2 * EDGE, height: PLOT_HEIGHT + 2 * EDGE, margin: -EDGE }} pointerEvents="none">
          {children}
        </Canvas>
        <Animated.View style={[styles.cursor, cursor]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  plot: { height: PLOT_HEIGHT, marginHorizontal: SIDE },
  cursor: { position: "absolute", left: 0, top: -4, bottom: -4, width: 1.5, backgroundColor: "rgba(255, 255, 255, 0.7)" },
});
