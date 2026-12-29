import { useState } from "react";
import { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { soft } from "@/design/theme";
import { feel } from "@/device/feel";
import { GLAD, LOOKS, LOWER, PULLED } from "@/mascot/looking";

/** Once pulled enough, a finger that trembles does not change it, in points. */
const TREMBLES = 8;
/** Slowly at first, to see the eyes go. */
const LEAVES = { duration: 340, easing: Easing.bezier(0.5, 0, 0.2, 1) };

/**
 * A list pulled down from its top asks for what is new, which `Looking` shows. Its scroll handler says when a finger takes it, moves it and lets it
 * go. `at`: how far down it is. Not `RefreshControl`: with this version of React Native, it does not show.
 */
export function usePull(at: SharedValue<number>, onRefresh?: () => Promise<unknown>) {
  const canRefresh = onRefresh !== undefined;
  const isHeld = useSharedValue(false);
  /** The finger has pulled enough: letting go refreshes. */
  const isReady = useSharedValue(false);
  /** From 0 to 1: the list stays lower, and the eyes look for what is new. */
  const lowered = useSharedValue(0);
  const [isBusy, setBusy] = useState(false);
  const refresh = async () => {
    setBusy(true);
    await Promise.allSettled([onRefresh?.(), new Promise((resolve) => setTimeout(resolve, LOOKS))]);
    setBusy(false);
    lowered.value = withDelay(GLAD, withTiming(0, LEAVES));
  };
  const taken = () => {
    "worklet";
    isHeld.value = true;
  };
  const moved = (y: number) => {
    "worklet";
    at.set(y);
    if (!canRefresh || !isHeld.value || lowered.value !== 0) return;
    const isEnough = y <= (isReady.value ? TREMBLES : 0) - PULLED;
    if (isEnough && !isReady.value) scheduleOnRN(feel.touch);
    isReady.value = isEnough;
  };
  const letGo = () => {
    "worklet";
    isHeld.value = false;
    if (!isReady.value) return;
    isReady.value = false;
    lowered.value = withTiming(1, { duration: 260, easing: soft });
    scheduleOnRN(refresh);
  };
  const lower = useAnimatedStyle(() => ({ transform: [{ translateY: LOWER * lowered.value }] }));
  return { taken, moved, letGo, lower, looking: { at, isHeld, isReady, lowered, isBusy } };
}
