import type { RankedTrack, RecordName } from "@choosy/shared/api";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOut, FadeOutUp, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { colors, metalOf, soft } from "@/design/theme";
import { Words } from "@/design/words";

export const GOAL_HEIGHT = 118;
const BAR = 168;

/** Under the card: how far the next record is, in the colour of the one I have, or how far the mix is. */
export function Goal({ words, record, done }: { words: ReactNode; record?: RecordName; done: number }) {
  const width = useSharedValue(done);
  useEffect(() => width.set(withTiming(done, { duration: 700, easing: soft })), [done, width]);
  const full = useAnimatedStyle(() => ({ width: Math.max(0.03, width.value) * BAR }));
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOutUp.duration(200)} style={[styles.box, styles.goal]}>
      <Words kind="strong">{words}</Words>
      <View style={styles.bar}>
        <Animated.View style={[styles.full, { backgroundColor: metalOf(record) }, full]} />
      </View>
    </Animated.View>
  );
}

export interface ClimbOf {
  /** The three places around the winner, as they are now. */
  rows: RankedTrack[];
  /** The place of the first of them, from 0. */
  first: number;
  /** Where the winner is among them, and how many places it has just won. */
  winner: number;
  rose: number;
}

const ROW = 38;
const MOVES = { duration: 620, easing: Easing.bezier(0.3, 1.3, 0.5, 1) } as const;

/** Where the winner was and where it is now. Null when it is not in the ranking. */
export function climbOf(before: RankedTrack[], after: RankedTrack[], trackId: number): ClimbOf | null {
  const at = after.findIndex((row) => row.track.track_id === trackId);
  const was = before.findIndex((row) => row.track.track_id === trackId);
  if (at < 0 || was < 0 || after.length < 3) return null;
  const first = Math.max(0, Math.min(after.length - 3, at - 1));
  return { rows: after.slice(first, first + 3), first, winner: at - first, rose: Math.max(0, was - at) };
}

/** The winner takes its place among its neighbours. Only after the answer: it would weigh on the choice before. */
export function Climb({ rows, first, winner, rose }: ClimbOf) {
  const by = Math.min(3, rose);
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={[styles.box, styles.climb]} accessible accessibilityLabel={`${rows[winner]!.track.title} is now number ${first + winner + 1}`}>
      {rows.map(({ track }, i) => (
        <Place key={track.track_id} place={first + i + 1} title={track.title} isUp={i === winner} from={i === winner ? by * ROW : by && i > winner ? -ROW : 0} />
      ))}
    </Animated.View>
  );
}

function Place({ place, title, isUp, from }: { place: number; title: string; isUp: boolean; from: number }) {
  const isStill = useReducedMotion();
  const y = useSharedValue(isStill ? 0 : from);
  useEffect(() => y.set(withDelay(120, withTiming(0, MOVES))), [y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const color = isUp ? colors.page : colors.quiet;
  return (
    <Animated.View style={[styles.place, isUp && styles.up, moved]}>
      <Words maxFontSizeMultiplier={1.2} style={[styles.number, { color }]}>
        {place}
      </Words>
      <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, { color, fontWeight: isUp ? "600" : "400" }]}>
        {title}
      </Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: "absolute", left: 0, right: 0, height: GOAL_HEIGHT, justifyContent: "center" },
  goal: { alignItems: "center", gap: 14 },
  bar: { width: BAR, height: 6, borderRadius: 3, backgroundColor: "rgba(255, 255, 255, 0.18)", overflow: "hidden" },
  full: { height: 6, borderRadius: 3 },
  climb: { overflow: "hidden" },
  place: { flexDirection: "row", alignItems: "center", gap: 12, height: ROW, paddingHorizontal: 16, borderRadius: 12 },
  up: { zIndex: 1, backgroundColor: colors.text },
  number: { width: 24, fontWeight: "700", fontVariant: ["tabular-nums"] },
  title: { flex: 1 },
});
