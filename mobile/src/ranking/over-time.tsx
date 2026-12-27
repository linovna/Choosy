import type { RankedTrack, RatingHistory } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { curvePath } from "@choosy/shared/rating-history";
import { ratingScale } from "@choosy/shared/rating-scale";
import { Group, Path, processTransform2d, Skia, type SkPath } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { EDGE, Plot, PLOT_HEIGHT, usePlotWidth } from "@/ranking/plot";

/** The first five songs, on the chart and in the list. */
export const FIVE = ["#b15aff", "#e76624", "#00a888", "#d28e05", "#e24d8b"];

interface OverTimeProps {
  /** As they are ranked today. */
  tracks: Pick<RankedTrack, "track">[];
  history: Pick<RatingHistory, "duels" | "ratings">;
  heardId: number | null;
  onStop: (moment: number | null) => void;
}

/** How the ranking moved, from the first duel to today. */
export function OverTime({ tracks, history, heardId, onStop }: OverTimeProps) {
  const width = usePlotWidth();
  const { duels, ratings } = history;
  const stops = useMemo(() => duels.map((duel) => duel / duels.at(-1)!), [duels]);
  const { curves, others } = useMemo(() => {
    const { place } = ratingScale(Object.values(ratings).flat());
    const size = processTransform2d([{ translateX: EDGE }, { translateY: EDGE }, { scaleX: width / duels.at(-1)! }, { scaleY: PLOT_HEIGHT }]);
    const curves = new Map<number, SkPath>();
    for (const [id, curve] of Object.entries(ratings)) {
      const path = Skia.Path.MakeFromSVGString(curvePath(curve, duels, place));
      if (path) curves.set(Number(id), Skia.PathBuilder.MakeFromPath(path).transform(size).build());
    }
    // In one drawing: there may be hundreds of them.
    const others = Skia.PathBuilder.Make();
    const five = new Set(tracks.slice(0, FIVE.length).map((t) => t.track.track_id));
    for (const [id, curve] of curves) if (!five.has(id)) others.addPath(curve);
    return { curves, others: others.build() };
  }, [duels, ratings, tracks, width]);
  const line = { style: "stroke", strokeCap: "round", strokeJoin: "round" } as const;
  const heard = heardId === null ? undefined : curves.get(heardId);
  return (
    <>
      <Plot label={t("How the ranking moved, from the first duel to today")} stops={stops} onStop={onStop}>
        <Group>
          <Path path={others} {...line} strokeWidth={1.5} color="rgba(255, 255, 255, 0.17)" />
          {tracks
            .slice(0, FIVE.length)
            .map(({ track }, i) => ({ path: curves.get(track.track_id), color: FIVE[i]!, id: track.track_id }))
            .reverse()
            .map(({ path, color, id }) => path && <Path key={id} path={path} {...line} strokeWidth={2.75} color={color} />)}
          {heard && <Path path={heard} {...line} strokeWidth={4} color="#fff" />}
        </Group>
      </Plot>
      <View style={styles.axis}>
        <Words style={styles.small} quiet>
          {t("First duel")}
        </Words>
        <Words style={styles.small} quiet>
          {t("Today")}
        </Words>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  axis: { flexDirection: "row", justifyContent: "space-between", marginHorizontal: SIDE, marginTop: 8, marginBottom: 10 },
  small: { fontSize: 13, lineHeight: 17 },
});
