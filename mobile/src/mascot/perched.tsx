import { CLIMB } from "@choosy/shared/sign-up";
import { useEffect, type RefObject } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** 8% is the empty margin of their drawing: the eyes stand on the edge. */
const STANDS = 0.08;
/** Their height, in points. */
const LARGEST = 132;
const SMALLEST = 60;
/** Their part of the room above the edge: the rest is to jump, and for the page to breathe. */
const PART = 0.36;
/** The least room they need. */
export const PERCH = SMALLEST * 1.4;

/** The eyes come up from behind an edge, look, then stand on it. `room`: what is free above it, which gives their size. */
export function Perched({ eyes, room }: { eyes: RefObject<EyesHandle | null>; room: SharedValue<number> }) {
  const isReduced = useReducedMotion();
  const at = useSharedValue(isReduced ? STANDS : 1.1);
  useEffect(() => {
    if (isReduced) return;
    const rise = { duration: CLIMB * 0.36, easing: Easing.out(Easing.back(1.6)) };
    at.set(withDelay(200, withSequence(withTiming(0.52, rise), withDelay(CLIMB * 0.28, withTiming(STANDS, rise)))));
  }, [at, isReduced]);
  const place = useAnimatedStyle(() => ({
    transform: [{ scale: Math.min(LARGEST, Math.max(SMALLEST, room.value * PART)) / LARGEST }, { translateY: at.value * LARGEST }],
  }));
  return (
    <View style={styles.behind}>
      <Animated.View style={[styles.eyes, place]}>
        <Eyes ref={eyes} height={LARGEST} life="calm" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  behind: { flexGrow: 1, minHeight: PERCH, alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  eyes: { transformOrigin: "bottom" },
});
