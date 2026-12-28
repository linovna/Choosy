import { t } from "@choosy/shared/i18n";
import type { Gaze } from "@choosy/shared/mascot";
import { useMe } from "@choosy/shared/queries";
import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Eyes, type EyesHandle } from "@/mascot/eyes";

/** Pulled down by this many points, a page asks for what is new when it is let go. */
export const PULLED = 70;
/** How much lower it stays meanwhile, for the eyes. */
export const LOWER = 60;
/** The least time they look, then how long they are glad before they leave, in ms: quicker, they would only twitch. */
export const LOOKS = 560;
export const GLAD = 340;

const HEIGHT = 40;
/** They only begin to open once out, in points. */
const OUT = 30;
/** How open the finger alone makes them: the rest comes at once, when it has pulled enough. */
const HALF = 0.6;

/** Where they look for what is new, and for how long, in ms: a side, the other, then all the way round. */
const SEARCH: [gaze: Gaze, ms: number][] = [
  [[-0.9, 0.1], 280],
  [[0.9, 0.1], 340],
  ...Array.from({ length: 12 }, (_, i): [Gaze, number] => [[0.92 * Math.cos(((i + 1) * Math.PI) / 6), 0.92 * Math.sin(((i + 1) * Math.PI) / 6)], 75]),
];

/** They blink as they pass the bottom: a pupil halfway up would cut the line of a shut eye. */
const BLINKS = 4;

interface LookingProps {
  /** How far down the page is, in points: below 0, it is pulled. */
  at: SharedValue<number>;
  isHeld: SharedValue<boolean>;
  /** Letting go now would refresh the page. */
  isReady: SharedValue<boolean>;
  /** From 0 to 1: the page stays lowered. */
  lowered: SharedValue<number>;
  /** What is new is on its way. */
  isBusy: boolean;
  /** Where the page begins. */
  top: number;
}

/** The eyes one wears, above a page pulled down: they wake under the finger, look for what is new, and leave glad. At rest, nothing of them is there. */
export function Looking(props: LookingProps) {
  const { at, isHeld, lowered, isBusy } = props;
  const [isOut, setOut] = useState(false);
  useAnimatedReaction(
    () => (lowered.value > 0 ? true : at.value > -2 ? false : isHeld.value ? true : null),
    // A page that only bounces does not call them.
    (now, before) => {
      if (now !== null && now !== before) scheduleOnRN(setOut, now);
    },
  );
  return (isOut || isBusy) && <Awake {...props} />;
}

function Awake({ at, isReady, lowered, isBusy, top }: LookingProps) {
  const { data: me } = useMe();
  const isReduced = useReducedMotion();
  const eyes = useRef<EyesHandle>(null);
  /** From 0 to 1, each on its own: wide open, kept open without the finger, shut by a blink, smiling. */
  const wide = useSharedValue(0);
  const awake = useSharedValue(isReduced ? 1 : 0);
  const blink = useSharedValue(0);
  const smile = useSharedValue(0);

  useAnimatedReaction(
    () => isReady.value,
    (now, before) => {
      if (now !== before && !isReduced) wide.value = now ? withSpring(1, { stiffness: 420, damping: 14 }) : withSpring(0, { stiffness: 260, damping: 18 });
    },
  );
  useAnimatedReaction(
    () => lowered.value > 0,
    (now, before) => {
      if (now && !before) awake.value = 1;
    },
  );

  // Down, at the finger.
  useEffect(() => eyes.current?.hold([0, 0.85]), []);
  useEffect(() => {
    if (!isBusy || isReduced) return;
    const mine = eyes.current;
    const shut = (wait: number) => blink.set(withDelay(wait, withSequence(withTiming(1, { duration: 70 }), withDelay(40, withTiming(0, { duration: 100 })))));
    let turn = 0;
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const [gaze, ms] = SEARCH[turn % SEARCH.length]!;
      if (turn % SEARCH.length === BLINKS) shut(0);
      mine?.hold(gaze);
      turn++;
      timer = setTimeout(look, ms);
    };
    smile.set(0);
    look();
    return () => {
      clearTimeout(timer);
      mine?.hold([0, 0.95]);
      shut(60);
      smile.set(withDelay(130, withTiming(1, { duration: 40 })));
      setTimeout(() => mine?.hold([0, 0.4]), 150);
    };
  }, [isBusy, isReduced, blink, smile]);

  const lids = useDerivedValue(() => {
    const pulled = Math.min(1, Math.max(0, (-at.value - OUT) / (PULLED - OUT)));
    const open = Math.min(1, Math.max(awake.value, HALF * pulled + wide.value));
    const shut = Math.max(1 - open, blink.value);
    // Half asleep, it is the lid at the top that is heavy.
    return { top: 0.5 * shut ** 0.7, bottom: Math.max(0.44 * shut ** 2, 0.2 * smile.value), across: 1 + 0.08 * wide.value + 0.05 * blink.value, high: 1 + 0.16 * wide.value };
  });
  const place = useAnimatedStyle(() => {
    const room = Math.max(0, -at.value) + LOWER * lowered.value;
    // In the middle of what the page leaves free, and never over it.
    return { transform: [{ translateY: Math.min((room - HEIGHT) / 2, room - HEIGHT - 4) - Math.max(0, at.value) }] };
  });
  return (
    <Animated.View style={[styles.eyes, { top }, place]} pointerEvents="none" accessible={isBusy} accessibilityLabel={t("Updating")} accessibilityElementsHidden={!isBusy}>
      <Eyes ref={eyes} height={HEIGHT} skin={me?.eyes_skin} life="asked" lids={lids} isOnlySeen />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  eyes: { position: "absolute", alignSelf: "center" },
});
