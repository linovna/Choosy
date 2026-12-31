import { daysNamed, scaleOf } from "@choosy/shared/admin";
import type { AdminDayFigure } from "@choosy/shared/api";
import { compact, exact, formatShortDay, percent } from "@choosy/shared/format";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const HEIGHT = 240;
/** For the scale, left of the days. */
const GUTTER = 36;

/** A figure for each day, up to today. The day under the finger is read above, and stays once it is lifted. */
export function Days({ days, isShare = false }: { days: AdminDayFigure[]; isShare?: boolean }) {
  const [pointed, point] = useState<number>();
  const [width, setWidth] = useState(0);
  const last = days.length - 1;
  const at = Math.min(pointed ?? last, last);
  const read = days[at];
  const ticks = isShare ? [0, 0.5, 1] : scaleOf(Math.max(...days.map(({ value }) => value ?? 0)));
  const top = ticks.at(-1) ?? 1;
  const say = (value: number | null) => (value === null ? "–" : isShare ? percent(value) : exact(value));
  const follow = (x: number) => width > 0 && point(Math.max(0, Math.min(last, Math.floor(((x - GUTTER) / (width - GUTTER)) * days.length))));
  if (!read) return null;
  return (
    <View style={styles.all}>
      <View accessible accessibilityLiveRegion="polite">
        <Words kind="title" style={styles.figure}>
          {say(read.value)}
        </Words>
        <Words quiet>{at === last ? "Today, so far" : formatShortDay(read.day)}</Words>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Day by day"
        accessibilityValue={{ text: `${formatShortDay(read.day)}: ${say(read.value)}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => point(Math.max(0, Math.min(last, at + (nativeEvent.actionName === "increment" ? 1 : -1))))}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent }) => follow(nativeEvent.locationX)}
        onResponderMove={({ nativeEvent }) => follow(nativeEvent.locationX)}
        style={styles.plot}
      >
        {/* Not touched: a place in the plot is then counted from its own edge. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {ticks.map((tick) => (
            <View key={tick} style={[styles.tick, { bottom: (tick / top) * HEIGHT }]}>
              {tick > 0 && (
                <Words kind="small" quiet maxFontSizeMultiplier={1} style={styles.small}>
                  {isShare ? percent(tick) : compact(tick)}
                </Words>
              )}
            </View>
          ))}
          <View style={styles.columns}>
            {days.map(({ day, value }, i) => (
              <View key={day} style={[styles.column, days.length > 40 && styles.thin]}>
                <View style={[styles.bar, { height: `${((value ?? 0) / top) * 100}%` }, i !== at && styles.other]} />
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={styles.names} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {(days.length > 7 ? daysNamed(days.length).filter((i) => i < last - 3 || i === last) : [0, last]).map((i) => (
          <Words key={i} kind="small" quiet maxFontSizeMultiplier={1} style={styles.small}>
            {formatShortDay(days[i]!.day)}
          </Words>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 18, paddingHorizontal: SIDE },
  figure: { fontSize: 44, lineHeight: 50 },
  plot: { height: HEIGHT },
  tick: { position: "absolute", left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  columns: { flex: 1, flexDirection: "row", alignItems: "flex-end", marginLeft: GUTTER },
  column: { flex: 1, height: "100%", justifyContent: "flex-end", paddingHorizontal: 1.5 },
  thin: { paddingHorizontal: 0.5 },
  bar: { minHeight: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.lilac },
  other: { opacity: 0.5 },
  names: { flexDirection: "row", justifyContent: "space-between", marginTop: -8, marginLeft: GUTTER },
  small: { fontSize: 12, lineHeight: 16 },
});
