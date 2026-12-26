import { MOODS, type Mood } from "@choosy/shared/mascot";
import { useMe } from "@choosy/shared/queries";
import kept from "expo-sqlite/kv-store";
import { useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import type { PageEnd } from "@/pages/page";

const FOUND = "eyes-found";
/** How far beyond the end one pulls to find them, then to make them play again. In points. */
const FINDS = 60;
const PLAYS = 32;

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
 * The end of Home: the eyes one wears, under the page. They come up as one pulls beyond its end for the first time, stay there from then on, and play
 * another mood each time one pulls again, or touches them.
 */
export function TheEnd({ isSeen, beyond, isHeld, toEnd }: PageEnd) {
  const { data: me } = useMe();
  const eyes = useRef<EyesHandle>(null);
  const next = useRef<() => Mood>(null);
  const isNew = useRef(false);
  // Without the spring of iOS, nobody could pull that far.
  const [isFound, setFound] = useState(() => Platform.OS !== "ios" || kept.getItemSync(FOUND) !== null);
  const isOut = useSharedValue(isFound);
  /** Once for each pull. */
  const hasPlayed = useSharedValue(false);

  const play = (mood?: Mood) => {
    feel.touch();
    next.current ??= moodsInTurn();
    eyes.current?.play(mood ?? next.current());
  };
  const stay = () => {
    isNew.current = true;
    kept.setItemSync(FOUND, "yes");
    setFound(true);
  };
  useAnimatedReaction(
    () => ({ isHeld: isHeld.value, isFar: beyond.value > (isOut.value ? PLAYS : FINDS) }),
    (now, before) => {
      if (now.isHeld && now.isFar && !hasPlayed.value) {
        hasPlayed.value = true;
        scheduleOnRN(play, isOut.value ? undefined : "delight");
        isOut.value = true;
      }
      if (before?.isHeld && !now.isHeld) {
        // The page grows once the finger is gone: under it, it would jump.
        if (hasPlayed.value && !isFound) scheduleOnRN(stay);
        hasPlayed.value = false;
      }
    },
  );
  // They come up with the finger, and give a little under it.
  const come = useAnimatedStyle(() => {
    const there = isOut.value ? 1 : interpolate(beyond.value, [8, FINDS], [0, 1], Extrapolation.CLAMP);
    return { opacity: there, transform: [{ translateY: 26 * (1 - there) + 0.12 * beyond.value }, { scale: 0.7 + 0.3 * there + 0.0012 * beyond.value }] };
  });
  return (
    <View
      style={isFound ? styles.room : styles.none}
      onLayout={() => {
        if (!isNew.current) return;
        isNew.current = false;
        toEnd();
      }}
      accessibilityElementsHidden={!isFound}
    >
      <Animated.View pointerEvents={isFound ? "auto" : "none"} style={[styles.end, come]}>
        <Eyes ref={eyes} height={48} skin={me?.eyes_skin} life="calm" isAway={!isSeen} onTouch={() => play()} />
        <Words kind="small" quiet>
          That’s all for now
        </Words>
      </Animated.View>
    </View>
  );
}

const HEIGHT = 113;
const styles = StyleSheet.create({
  room: { height: HEIGHT },
  // Already drawn at its place, in what the page keeps free for the bar.
  none: { height: 0 },
  end: { position: "absolute", top: 0, left: 0, right: 0, height: HEIGHT, alignItems: "center", justifyContent: "flex-end", gap: 10 },
});
