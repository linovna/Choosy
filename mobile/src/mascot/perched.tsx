import { CLIMB } from "@choosy/shared/sign-up";
import { useEffect, type RefObject } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** 8% is the empty margin of their drawing: the eyes stand on the edge. */
const STANDS = 0.08;

/** The eyes come up from behind an edge, look, then stand on it. */
export function Perched({ eyes, height }: { eyes: RefObject<EyesHandle | null>; height: number }) {
  const isReduced = useReducedMotion();
  const at = useSharedValue(isReduced ? STANDS : 1.1);
  useEffect(() => {
    if (isReduced) return;
    const rise = { duration: CLIMB * 0.36, easing: Easing.out(Easing.back(1.6)) };
    at.set(withDelay(200, withSequence(withTiming(0.52, rise), withDelay(CLIMB * 0.28, withTiming(STANDS, rise)))));
  }, [at, isReduced]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: at.value * height }] }));
  return (
    <View style={[styles.behind, { height: height * 1.5 }]}>
      <Animated.View style={place}>
        <Eyes ref={eyes} height={height} life="calm" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ behind: { alignItems: "center", justifyContent: "flex-end", overflow: "hidden" } });
