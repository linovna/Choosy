import type { PlacedTrack, RecordName } from "@choosy/shared/api";
import type { LineAnswer } from "@choosy/shared/duel-line";
import { plural } from "@choosy/shared/format";
import { PODIUM_FROM } from "@choosy/shared/ranking";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOut, FadeOutUp, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors, metalOf, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { useNumbers } from "@/device/numbers";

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

interface ClimbOf extends Changed {
  rows: PlacedTrack[];
  winner: number;
  /** How many places it has just won. */
  rose: number;
}

/** What the answer changed, for those who like figures: in places, below zero when it fell, and in points. */
interface Changed {
  up: number;
  points: number;
}

const ROW = 38;
const MOVES = { duration: 620, easing: Easing.bezier(0.3, 1.3, 0.5, 1) } as const;

/** The three places around the winner of an answer, itself among them. Null for an answer without a winner, or when the server said nothing. */
export function climbOf({ verdict, change, after }: LineAnswer): ClimbOf | null {
  const move = change?.move;
  // Before the podium means something, the places jump at every duel.
  if (!move || verdict === "D" || (after && after.placement_progress < PODIUM_FROM)) return null;
  const { place, place_before, rating_before, elo_rating, matches_played } = move.around.find(({ track }) => track.track_id === move.track_id)!;
  // Before its first duel, it had no place of its own. The points are those between the two ratings as they are read.
  const up = matches_played > 1 ? place_before - place : 0;
  const points = Math.round(elo_rating) - Math.round(rating_before);
  for (const first of [place - 1, place, place - 2]) {
    const rows = move.around.filter((row) => row.place >= first && row.place < first + 3);
    if (rows.length === 3) return { rows, winner: move.track_id, rose: Math.max(0, place_before - place), up, points };
  }
  return null;
}

/** The winner takes its place among its neighbours. Only after the answer: it would weigh on the choice before. */
export function Climb({ rows, winner, rose, up, points }: ClimbOf) {
  const hasNumbers = useNumbers();
  const by = Math.min(3, rose);
  const { track, place } = rows.find((row) => row.track.track_id === winner)!;
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={[styles.box, styles.climb]} accessible accessibilityLabel={`${track.title} is now number ${place}${hasNumbers ? `. ${inWords({ up, points })}` : ""}`}>
      {rows.map((row) => (
        <Place key={row.track.track_id} place={row.place} title={row.track.title} isUp={row.place === place} changed={hasNumbers && row.place === place ? { up, points } : undefined} from={row.place === place ? by * ROW : by && row.place > place ? -ROW : 0} />
      ))}
    </Animated.View>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "=");
const inWords = ({ up, points }: Changed) => `${up === 0 ? "Same place" : `${plural(Math.abs(up), "place")} ${up > 0 ? "up" : "down"}`}, ${plural(Math.abs(points), "point")} ${points < 0 ? "less" : "more"}`;

function Place({ place, title, isUp, from, changed }: { place: number; title: string; isUp: boolean; from: number; changed?: Changed }) {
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
      {changed && (
        <>
          <View style={styles.by}>
            {changed.up !== 0 && <Icon name={changed.up > 0 ? "rose" : "fell"} size={13} width={3.6} color={changed.up > 0 ? ROSE : FELL} />}
            <Words maxFontSizeMultiplier={1.2} style={[styles.figure, { color: changed.up > 0 ? ROSE : changed.up < 0 ? FELL : FAINT }]}>
              {changed.up === 0 ? "=" : Math.abs(changed.up)}
            </Words>
          </View>
          <Words maxFontSizeMultiplier={1.2} style={[styles.figure, styles.points, { color }]}>
            {signed(changed.points)}
          </Words>
        </>
      )}
    </Animated.View>
  );
}

/** Those of a ranking are too pale on the white line. */
const ROSE = "#0b7d4c";
const FELL = "#c0392f";
const FAINT = "rgba(15, 13, 19, 0.5)";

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
  by: { flexDirection: "row", alignItems: "center", gap: 2 },
  figure: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  points: { minWidth: 40, textAlign: "right" },
});
