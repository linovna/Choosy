import type { PlacedTrack, RecordName } from "@choosy/shared/api";
import type { LineAnswer } from "@choosy/shared/duel-line";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useEffect, useMemo, useState, type ReactNode } from "react";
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
const MOVES = { duration: 520, easing: Easing.bezier(0.3, 1.3, 0.5, 1) } as const;

/**
 * The three places around the winner of an answer, itself among them. After "Equal", around the song that gained the most, if the answer
 * moved it at all. Null when there is nothing to show, or when the server said nothing.
 */
export function climbOf({ verdict, change }: Pick<LineAnswer, "verdict" | "change">): ClimbOf | null {
  const move = change?.move;
  if (!move) return null;
  const { place, place_before, rating_before, elo_rating, matches_played } = move.around.find(({ track }) => track.track_id === move.track_id)!;
  // Before its first duel, it had no place of its own. The points are those between the two ratings as they are read.
  const up = matches_played > 1 ? place_before - place : 0;
  const points = Math.round(elo_rating) - Math.round(rating_before);
  if (verdict === "D" && place === place_before && points === 0) return null;
  for (const first of [place - 1, place, place - 2]) {
    const rows = move.around.filter((row) => row.place >= first && row.place < first + 3);
    if (rows.length === 3) return { rows, winner: move.track_id, rose: Math.max(0, place_before - place), up, points };
  }
  return null;
}

/** How long the places stay, in ms: they go on under the next duel, and whoever is faster sees those of each answer in turn. */
const STAYS = 1600;

/** What the last answer changed, for as long as it shows. Undo does not bring back that of the answer before. */
export function useClimb(answers: LineAnswer[]) {
  const [seen, setSeen] = useState(() => answers.map(({ key }) => key));
  // The server has not said yet what the very last one changes: the one before stays meanwhile.
  const last = answers.filter(({ change }) => change !== null).at(-1);
  const climb = useMemo(() => last && climbOf(last), [last]);
  const key = climb && !seen.includes(last!.key) ? last!.key : undefined;
  useEffect(() => {
    if (key === undefined) return;
    const leave = () => setSeen((all) => (all.includes(key) ? all : [...all, key]));
    const timer = setTimeout(leave, STAYS);
    return () => {
      clearTimeout(timer);
      leave();
    };
  }, [key]);
  return key === undefined ? null : { ...climb!, of: key };
}

/** The winner takes its place among its neighbours. Only after the answer: it would weigh on the choice before. */
export function Climb({ rows, winner, rose, up, points }: ClimbOf) {
  const hasNumbers = useNumbers();
  const by = Math.min(3, rose);
  const { track, place } = rows.find((row) => row.track.track_id === winner)!;
  return (
    <Animated.View entering={FadeInDown.duration(300).easing(soft)} exiting={FadeOut.duration(200)} style={[styles.box, styles.climb]} accessible accessibilityLabel={t("{title} is now number {place}", { title: track.title, place }) + (hasNumbers ? `. ${inWords({ up, points })}` : "")}>
      {rows.map((row) => (
        <Place key={row.track.track_id} place={row.place} title={row.track.title} isUp={row.place === place} rating={hasNumbers && row.matches_played > 0 ? row.elo_rating : undefined} changed={hasNumbers && row.place === place ? { up, points } : undefined} from={row.place === place ? by * ROW : by && row.place > place ? -ROW : 0} />
      ))}
    </Animated.View>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "=");
const placesIn = (up: number) => (up === 0 ? t("Same place") : up > 0 ? tn(up, "{n} place up", "{n} places up") : tn(-up, "{n} place down", "{n} places down"));
const pointsIn = (points: number) => (points < 0 ? tn(-points, "{n} point less", "{n} points less") : tn(points, "{n} point more", "{n} points more"));
const inWords = ({ up, points }: Changed) => [placesIn(up), points !== 0 && pointsIn(points)].filter(Boolean).join(", ");

function Place({ place, title, isUp, from, rating, changed }: { place: number; title: string; isUp: boolean; from: number; rating?: number; changed?: Changed }) {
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
      {/* Each change is beside what it changed: the place here, the rating at the end. */}
      {changed && changed.up !== 0 && (
        <View style={styles.by}>
          <Icon name={changed.up > 0 ? "rose" : "fell"} size={13} width={3.6} color={changed.up > 0 ? ROSE : FELL} />
          <Words maxFontSizeMultiplier={1.2} style={[styles.figure, { color: changed.up > 0 ? ROSE : FELL }]}>
            {Math.abs(changed.up)}
          </Words>
        </View>
      )}
      <Words maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.title, { color, fontWeight: isUp ? "600" : "400" }]}>
        {title}
      </Words>
      {changed && (
        <Words maxFontSizeMultiplier={1.2} style={[styles.figure, { color: changed.points > 0 ? ROSE : changed.points < 0 ? FELL : FAINT }]}>
          {signed(changed.points)}
        </Words>
      )}
      {rating !== undefined && <Rating value={rating} from={rating - (changed?.points ?? 0)} color={color} />}
    </Animated.View>
  );
}

/** In ms: the rating goes from what it was to what it is, while its song climbs. */
const COUNTS = 600;

function Rating({ value, from, color }: { value: number; from: number; color: string }) {
  const isStill = useReducedMotion();
  const [shown, setShown] = useState(isStill ? value : from);
  useEffect(() => {
    if (isStill || from === value) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function count(now) {
      const done = Math.min(1, Math.max(0, (now - start) / COUNTS));
      setShown(from + (value - from) * (1 - (1 - done) ** 3));
      if (done < 1) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, from, isStill]);
  return (
    <Words maxFontSizeMultiplier={1.2} style={[styles.figure, styles.rating, { color }]}>
      {Math.round(shown)}
    </Words>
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
  by: { flexDirection: "row", alignItems: "center", gap: 2, marginLeft: -8 },
  figure: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  rating: { minWidth: 42, textAlign: "right" },
});
