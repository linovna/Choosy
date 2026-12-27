import { CLIMB } from "@choosy/shared/sign-up";
import { useEffect, useState, type RefObject } from "react";
import { Keyboard, Platform, StyleSheet, useWindowDimensions } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { soft } from "@/design/theme";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** 8% is the empty margin of their drawing: the eyes stand on the edge. */
const STANDS = 0.08;
/** Their height, in points, and beside the keyboard. A small screen has smaller ones. */
const LARGE = { height: 112, ofScreen: 0.128 };
const SMALL = 64;
/** What is free above them, in their height: to jump, and for the page to breathe. */
const ROOM = { large: 1.7, small: 1.4 };

/** The way the keyboard says that it comes and goes, before it does where the system allows it. */
const [COMES, GOES] = Platform.OS === "ios" ? (["keyboardWillShow", "keyboardWillHide"] as const) : (["keyboardDidShow", "keyboardDidHide"] as const);
/** From one field to the next, the keyboard leaves and comes back: nothing moves for that, in ms. */
const PASSES = 120;

function useIsTyping() {
  const [isTyping, setTyping] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    let leaving: ReturnType<typeof setTimeout>;
    const comes = Keyboard.addListener(COMES, () => {
      clearTimeout(leaving);
      setTyping(true);
    });
    const goes = Keyboard.addListener(GOES, () => {
      clearTimeout(leaving);
      leaving = setTimeout(() => setTyping(false), PASSES);
    });
    return () => {
      clearTimeout(leaving);
      comes.remove();
      goes.remove();
    };
  }, []);
  return isTyping;
}

/** The eyes come up from behind an edge, look, then stand on it. They make themselves small for the keyboard. */
export function Perched({ eyes }: { eyes: RefObject<EyesHandle | null> }) {
  const isReduced = useReducedMotion();
  const height = Math.min(LARGE.height, useWindowDimensions().height * LARGE.ofScreen);
  const at = useSharedValue(isReduced ? STANDS : 1.1);
  useEffect(() => {
    if (isReduced) return;
    const rise = { duration: CLIMB * 0.36, easing: Easing.out(Easing.back(1.6)) };
    at.set(withDelay(200, withSequence(withTiming(0.52, rise), withDelay(CLIMB * 0.28, withTiming(STANDS, rise)))));
  }, [at, isReduced]);
  const isTyping = useIsTyping();
  const small = useSharedValue(isTyping ? 1 : 0);
  useEffect(() => small.set(withTiming(isTyping ? 1 : 0, { duration: isReduced ? 0 : 320, easing: soft })), [small, isTyping, isReduced]);
  const room = useAnimatedStyle(() => ({ height: interpolate(small.value, [0, 1], [height * ROOM.large, SMALL * ROOM.small]) }));
  const place = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(small.value, [0, 1], [1, SMALL / height]) }, { translateY: at.value * height }] }));
  return (
    <Animated.View style={[styles.behind, room]}>
      <Animated.View style={[styles.eyes, place]}>
        <Eyes ref={eyes} height={height} life="calm" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  behind: { alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  eyes: { transformOrigin: "bottom" },
});
