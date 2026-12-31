import { useMe } from "@choosy/shared/queries";
import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { feel } from "@/device/feel";
import { useBeat } from "@/duel/beat";
import type { Side } from "@/duel/card";
import { cornerOf } from "@/duel/picture";
import { Eyes, prepareEyes, type EyesHandle } from "@/mascot/eyes";

/** In ms: they only come for someone who takes the time to listen. */
export const LONG = 4000;
/** A silence shorter than this, in ms, is only the way from one song to the other. */
const SILENCE = 700;
/** By then, in ms, the card is in place and the song has started: a good moment to get them ready. */
const READY = 1500;

/** In points: small, they only watch. */
const HEIGHT = 52;
const WIDTH = (HEIGHT * 180) / 96;
/** The part of them that the card always hides: when they blink, the line they become is just over its edge. */
const BEHIND = 0.37;
/** On the bass, how far they go down, in points, and how much they squash. */
const NODS = 4;
const SQUASH = 0.06;
/** A finger that pulls the card is watched from there, in % of the width. */
const PULLED = 2.5;

/** How often a touch makes them duck. */
const HIDES = 0.3;

/** In ms: they look over the edge first, then stand on it. */
const PEEKS = { rise: 320, stays: 420 };
const rise = { duration: 420, easing: Easing.out(Easing.back(1.7)) };

interface Props {
  heard: Side | null;
  /** Whether the duel is answered, and by which song. */
  isChosen: boolean;
  won: Side | null;
  size: number;
  /** Where they stand along the edge, in % of the width: a finger that pulls the card moves it. */
  over: SharedValue<number>;
  /** How many times they were touched. */
  pokes: number;
}

/**
 * After a while with the same song, the eyes come up from behind the card, between the two songs. They look at the one that is heard, or where the
 * finger goes, and leave with the answer. They never judge it.
 */
export function ListeningEyes(props: Props) {
  const { heard, isChosen } = props;
  const [isLong, setLong] = useState(false);
  useEffect(() => {
    const isQuiet = isChosen || heard === null;
    const timer = setTimeout(() => setLong(!isQuiet), isQuiet ? SILENCE : LONG);
    return () => clearTimeout(timer);
  }, [heard, isChosen]);
  const { data: me } = useMe();
  const skin = me?.eyes_skin;
  const isListening = heard !== null && !isChosen;
  useEffect(() => {
    if (!isListening) return;
    const timer = setTimeout(() => prepareEyes(skin), READY);
    return () => clearTimeout(timer);
  }, [isListening, skin]);
  const isOut = isLong && !isChosen;
  const [isThere, setThere] = useState(false);
  if (isOut && !isThere) setThere(true);
  return isThere && <Standing {...props} skin={skin} isOut={isOut} onGone={() => setThere(false)} />;
}

function Standing({ heard, won, isChosen, size, over, pokes, skin, isOut, onGone }: Props & { skin: string | null | undefined; isOut: boolean; onGone: () => void }) {
  const isStill = useReducedMotion();
  const eyes = useRef<EyesHandle>(null);
  const beat = useBeat(isOut && heard !== null);

  /** 0 behind the card, 1 standing on its edge. */
  const up = useSharedValue(0);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    const leave = () => gone.current();
    if (isOut) up.set(isStill ? withTiming(1, { duration: 300 }) : withSequence(withTiming(0.5, { duration: PEEKS.rise, easing: Easing.out(Easing.cubic) }), withDelay(PEEKS.stays, withTiming(1, rise))));
    else {
      const down = withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }, (isOver) => {
        if (isOver) scheduleOnRN(leave);
      });
      // With an answer, a little jump before they dive.
      up.set(isChosen && !isStill ? withSequence(withTiming(1.16, { duration: 110, easing: Easing.out(Easing.quad) }), down) : down);
    }
    // `isChosen` only says how they leave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOut, isStill, up]);

  // Where they look: at the other song as they come, then at the one heard, unless a finger pulls the card.
  const [isNew, setNew] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setNew(false), PEEKS.rise + PEEKS.stays);
    return () => clearTimeout(timer);
  }, []);
  const [rest] = useState(() => over.get());
  const [pulled, setPulled] = useState<Side | null>(null);
  useAnimatedReaction(
    // The seam leaves the side that the finger goes to.
    () => (over.value - rest > PULLED ? 0 : rest - over.value > PULLED ? 1 : null),
    (now, was) => {
      if (now !== was) scheduleOnRN(setPulled, now);
    },
  );
  const looks = isChosen ? won : (pulled ?? (isNew && heard !== null ? ((1 - heard) as Side) : heard));
  useEffect(() => eyes.current?.hold(looks === null ? [0, -0.2] : [looks ? 0.56 : -0.56, -0.12], true), [looks]);

  // Touched, they play one of their moods where they stand. Now and then they duck first, never twice in a row.
  const answered = useRef(pokes);
  const hasHidden = useRef(false);
  useEffect(() => {
    if (answered.current === pokes) return;
    answered.current = pokes;
    if (!isOut) return;
    feel.touch();
    if (isStill) return;
    hasHidden.current = !hasHidden.current && Math.random() < HIDES;
    if (!hasHidden.current) {
      eyes.current?.poke();
      return;
    }
    up.set(withSequence(withTiming(0.12, { duration: 130, easing: Easing.out(Easing.quad) }), withDelay(260, withTiming(1, rise))));
    const timer = setTimeout(() => eyes.current?.poke(), 560);
    return () => clearTimeout(timer);
  }, [pokes, isOut, isStill, up]);

  /** They stay on the straight part of the edge. */
  const least = cornerOf(size) + WIDTH / 2 - 8;
  const place = useAnimatedStyle(() => ({
    opacity: isStill ? Math.min(1, up.value) : 1,
    transform: [
      { translateX: Math.max(least, Math.min(size - least, (size * over.value) / 100)) - WIDTH / 2 },
      { translateY: -HEIGHT * (1 - BEHIND) * (isStill ? 1 : up.value) + beat.value * NODS },
      // The whole of them, not their drawing: that would be made again at each nod.
      { scaleX: 1 + beat.value * SQUASH * 0.6 },
      { scaleY: 1 - beat.value * SQUASH },
    ],
  }));
  return (
    <Animated.View hitSlop={10} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.eyes, place]}>
      <Eyes ref={eyes} height={HEIGHT} skin={skin} life="calm" isOnlySeen />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ eyes: { position: "absolute", top: 0, left: 0 } });
