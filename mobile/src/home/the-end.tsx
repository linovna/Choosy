import { t } from "@choosy/shared/i18n";
import { MOODS, type Mood } from "@choosy/shared/mascot";
import { useMe } from "@choosy/shared/queries";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform, StyleSheet } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { soft } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import type { PageEnd } from "@/pages/page";
import { useIsShown } from "@/pages/pager";

/** Without the spring of iOS, nobody could pull far enough to find them: they are always there. */
const HIDES = Platform.OS === "ios";
/** How far beyond the end one pulls to find them, then to make them play again. In points. */
const FINDS = 60;
const PLAYS = 32;
/** How long they stay after the last time they played, in ms. */
const STAYS = 8000;
/** How long they take to go, in ms. */
const LEAVES = 450;
const HEIGHT = 113;

/** Every mood once, in an order of its own, before any comes back. */
export function moodsInTurn(random = Math.random) {
  let left: Mood[] = [];
  let last: Mood | undefined;
  return () => {
    if (left.length === 0) left = MOODS.filter((mood) => mood !== last);
    [last] = left.splice(Math.floor(random() * left.length), 1);
    return last!;
  };
}

/**
 * The end of Home: the eyes one wears, under the page. They come up as one pulls beyond its end, and play another mood each time one pulls again, or
 * touches them. Left alone they go back under, and so they do when one leaves the page.
 */
export function TheEnd({ isSeen, beyond, isHeld, toEnd }: PageEnd) {
  const { data: me } = useMe();
  const isShown = useIsShown();
  const eyes = useRef<EyesHandle>(null);
  const next = useRef<() => Mood>(null);
  const isNew = useRef(false);
  const [isFound, setFound] = useState(!HIDES);
  /** How many times they played: each one starts the wait again. */
  const [turns, setTurns] = useState(0);
  /** From 0, under the page, to 1. */
  const out = useSharedValue(HIDES ? 0 : 1);
  const room = useSharedValue(HIDES ? 0 : HEIGHT);
  /** Once for each pull. */
  const hasPlayed = useSharedValue(false);

  const play = () => {
    feel.touch();
    const isFirst = !next.current;
    next.current ??= moodsInTurn();
    eyes.current?.play(isFirst ? "delight" : next.current());
    setTurns((n) => n + 1);
  };
  const stay = () => {
    isNew.current = true;
    room.set(HEIGHT);
    setFound(true);
  };
  useAnimatedReaction(
    () => ({ isHeld: isHeld.value, isFar: beyond.value > (out.value === 1 ? PLAYS : FINDS) }),
    (now, before) => {
      if (now.isHeld && now.isFar && !hasPlayed.value) {
        hasPlayed.value = true;
        out.value = 1;
        scheduleOnRN(play);
      }
      if (before?.isHeld && !now.isHeld) {
        // The page grows once the finger is gone: under it, it would jump.
        if (hasPlayed.value && room.value === 0) scheduleOnRN(stay);
        hasPlayed.value = false;
      }
    },
  );

  useEffect(() => {
    if (!HIDES || !isFound) return;
    const timer = setInterval(() => {
      if (isHeld.get()) return;
      out.set(withTiming(0, { duration: LEAVES, easing: soft }));
      room.set(withTiming(0, { duration: LEAVES, easing: soft }, (isDone) => isDone && scheduleOnRN(setFound, false)));
    }, STAYS);
    return () => clearInterval(timer);
  }, [isFound, turns, isHeld, out, room]);
  // Out of sight, at once: another page, another screen, or the app closed.
  useEffect(() => {
    if (!HIDES || !isShown) return;
    const hide = () => {
      out.set(0);
      room.set(0);
      setFound(false);
    };
    const heard = AppState.addEventListener("change", (state) => state === "background" && hide());
    return () => {
      heard.remove();
      hide();
    };
  }, [isShown, out, room]);

  const place = useAnimatedStyle(() => ({ height: room.value }));
  // They come up with the finger, and give a little under it.
  const come = useAnimatedStyle(() => {
    const there = Math.max(out.value, interpolate(beyond.value, [8, FINDS], [0, 1], Extrapolation.CLAMP));
    return { opacity: there, transform: [{ translateY: 26 * (1 - there) + 0.12 * beyond.value }, { scale: 0.7 + 0.3 * there + 0.0012 * beyond.value }] };
  });
  return (
    <Animated.View
      style={place}
      onLayout={() => {
        if (!isNew.current) return;
        isNew.current = false;
        toEnd();
      }}
      accessibilityElementsHidden={!isFound}
    >
      {/* Already drawn at its place, in what the page keeps free for the bar. */}
      <Animated.View pointerEvents={isFound ? "auto" : "none"} style={[styles.end, come]}>
        <Eyes ref={eyes} height={48} skin={me?.eyes_skin} life="calm" isAway={!isSeen} onTouch={play} />
        <Words kind="small" quiet>
          {t("That’s all for now")}
        </Words>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  end: { position: "absolute", top: 0, left: 0, right: 0, height: HEIGHT, alignItems: "center", justifyContent: "flex-end", gap: 10 },
});
