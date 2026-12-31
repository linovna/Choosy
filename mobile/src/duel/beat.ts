import { useEffect } from "react";
import { useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { onClock } from "@/design/clock";

/** From one nod to the next, in ms: a calm song. */
const CALM = 560;
/** The part of it that goes down. */
const DOWN = 0.18;
/** Once silent, the time to settle, in ms. */
const SETTLES = 400;

/**
 * The nods of whoever listens, from 0 to 1. Always 0 with "reduce motion". They do not follow the sound: the phone only gives it by changing
 * how the song is played while it plays, which is heard as a cut, then hands over each of its samples, 88 000 a second.
 */
export function useBeat(isHeard: boolean) {
  const isStill = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (!isHeard || isStill) return;
    const end = onClock((ms) => {
      const part = (ms % CALM) / CALM;
      beat.set(part < DOWN ? part / DOWN : ((1 - part) / (1 - DOWN)) ** 2);
    });
    return () => {
      end();
      beat.set(withTiming(0, { duration: SETTLES }));
    };
  }, [isHeard, isStill, beat]);
  return beat;
}
