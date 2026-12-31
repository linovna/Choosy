import { t } from "@choosy/shared/i18n";
import { ratingScale } from "@choosy/shared/rating-scale";
import { Circle, DashPathEffect, Group, Path, Skia } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { EDGE, Plot, PLOT_HEIGHT, usePlotWidth } from "@/ranking/plot";

/** A song in the order of the album: how high it is in the ranking shown, and in mine. */
export interface Height {
  id: number;
  rating: number;
  mine?: number;
}

interface TrackByTrackProps {
  songs: Height[];
  /** Lit: the one heard, or the one touched. */
  litId: number | null;
  /** The one touched. */
  at: number | null;
  onStop: (index: number) => void;
}

/** Up to this many songs, each number has its place under the chart. */
const ALL_NUMBERS = 20;

/** The ranking in the order of the album: where it peaks, where it dips. */
export function TrackByTrack({ songs, litId, at, onStop }: TrackByTrackProps) {
  const width = usePlotWidth();
  const { stops, points, line, mine } = useMemo(() => {
    const stops = songs.map((_, i) => (i + 0.5) / songs.length);
    // Each on its own scale: the ratings of a few duels are closer to each other than those of many.
    const pointsOf = (ratings: number[]) => {
      const { place } = ratingScale(ratings);
      return ratings.map((rating, i) => ({ x: EDGE + stops[i]! * width, y: EDGE + (0.96 - 0.92 * place(rating)) * PLOT_HEIGHT }));
    };
    const lineOf = (points: { x: number; y: number }[]) => {
      const path = Skia.PathBuilder.Make();
      points.forEach(({ x, y }, i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      return path.build();
    };
    const points = pointsOf(songs.map((s) => s.rating));
    const own = songs.flatMap((s) => s.mine ?? []);
    return { stops, points, line: lineOf(points), mine: own.length === songs.length ? lineOf(pointsOf(own)) : null };
  }, [songs, width]);
  const every = Math.ceil(songs.length / ALL_NUMBERS);
  return (
    <>
      <Plot label={t("Each song in the order of the album, higher when it is ranked higher")} stops={stops} at={at} onStop={onStop}>
        {mine && (
          <Path path={mine} style="stroke" strokeWidth={2} strokeCap="round" color="rgba(255, 255, 255, 0.4)">
            <DashPathEffect intervals={[2, 5]} />
          </Path>
        )}
        <Path path={line} style="stroke" strokeWidth={2.5} strokeCap="round" strokeJoin="round" color={colors.purple} />
        {points.map(({ x, y }, i) => (
          <Group key={i}>
            <Circle cx={x} cy={y} r={songs[i]!.id === litId ? 8 : 7} color={colors.page} />
            <Circle cx={x} cy={y} r={songs[i]!.id === litId ? 6.5 : 4.5} color={songs[i]!.id === litId ? "#fff" : colors.purple} />
          </Group>
        ))}
      </Plot>
      <View style={styles.axis} accessibilityElementsHidden>
        {songs.map(({ id }, i) => (
          <Words key={id} quiet maxFontSizeMultiplier={1} style={styles.number}>
            {i % every === 0 ? i + 1 : ""}
          </Words>
        ))}
      </View>
      {mine && (
        <Words kind="small" quiet style={styles.dotted}>
          {t("Dotted: my ranking")}
        </Words>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  axis: { flexDirection: "row", marginHorizontal: SIDE, marginTop: 8, marginBottom: 10 },
  number: { flex: 1, textAlign: "center", fontSize: 12, lineHeight: 16, fontVariant: ["tabular-nums"] },
  dotted: { paddingHorizontal: SIDE, paddingBottom: 8 },
});
