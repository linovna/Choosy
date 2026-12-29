import { useEffect } from "react";
import { useFrameCallback, useReducedMotion, useSharedValue } from "react-native-reanimated";
import { heard } from "@/device/loudness";

/** Without news of the sound for this long, in ms, it beats like a calm song: a phone may not say what it plays. */
const PATIENCE = 500;
const CALM = 560;
/** The bass under this only hums. */
const HUMS = 0.42;
/** Once silent, the time to settle, in ms. */
const SETTLES = 900;

/** The strong hits of the bass in the song that is heard, about 0 to 1, for each frame that is drawn. Always 0 with "reduce motion". */
export function useBeat(isHeard: boolean) {
  const isStill = useReducedMotion();
  const beat = useSharedValue(0);
  const bass = useSharedValue(0);
  const last = useSharedValue({ id: 0, at: 0 });
  const isOn = useSharedValue(false);

  const frames = useFrameCallback(({ timestamp, timeSincePreviousFrame }) => {
    const { id, ms, moments } = heard.get();
    if (id !== last.get().id) last.set({ id, at: timestamp });
    const waited = timestamp - last.get().at;
    const now = !isOn.get() ? 0 : moments.length > 0 && waited < PATIENCE ? moments[Math.min(moments.length - 1, Math.floor((waited / ms) * moments.length))]! : (1 - (timestamp % CALM) / CALM) ** 2;
    // The same at 60 and at 120 frames a second.
    const steps = Math.min(4, (timeSincePreviousFrame ?? 16) / 16.7);
    const towards = (from: number, to: number, rise: number, fall: number) => from + (to - from) * (1 - (1 - (to > from ? rise : fall)) ** steps);
    bass.set(towards(bass.get(), now, 0.5, 0.12));
    beat.set(towards(beat.get(), Math.max(0, bass.get() - HUMS) * 1.7, 0.4, 0.3));
  }, false);

  useEffect(() => {
    isOn.set(isHeard);
    if (isStill) return;
    if (isHeard) {
      frames.setActive(true);
      return;
    }
    const timer = setTimeout(() => frames.setActive(false), SETTLES);
    return () => clearTimeout(timer);
  }, [isHeard, isStill, isOn, frames]);
  return beat;
}
