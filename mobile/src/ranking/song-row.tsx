import type { Track } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { memo, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Bars } from "@/design/bars";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player, usePreviewStatus } from "@/device/player";

interface SongRowProps {
  row: { track: Track };
  /** Null: it has none yet. Undefined: nothing is ranked here. */
  place?: number | null;
  /** How many places higher than in the other ranking; below zero, lower. Null: not ranked there. Undefined: nothing to compare. */
  up?: number | null;
  /** Of its curve, on the chart above. */
  color?: string;
  /** Among songs of several albums: its cover and its artist. */
  isMixed: boolean;
  /** Far ahead of the others. */
  isAhead?: boolean;
  /** Its rating, for those who asked for it. */
  figure?: string;
  /** Under the finger, on the chart. */
  isLit?: boolean;
  onMore?: (row: { track: Track }) => void;
}

/** The height of a line, without and with its cover. */
export const SONG = { alone: 54, mixed: 62 };

/** A song of a ranking. A touch plays it, or stops it. */
export const SongRow = memo(function SongRow({ row, place, up, color, isMixed, isAhead = false, figure, isLit = false, onMore }: SongRowProps) {
  const { track } = row;
  const status = usePreviewStatus(track.track_id);
  const isHeard = status === "playing" || status === "loading";
  const isFirst = place !== undefined && place !== null && place <= 3;
  const under = isMixed ? track.artist : isAhead ? "Far ahead of the others" : status === "error" ? "Cannot be heard for now" : undefined;
  return (
    <View style={[styles.row, { minHeight: isMixed ? SONG.mixed : SONG.alone }, isLit && styles.lit, !onMore && styles.alone]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[place && `${place}.`, track.title, under, up !== undefined && comparedWith(up), figure && `Rating: ${figure}`].filter(Boolean).join(" ")}
        accessibilityHint={isHeard ? "Stops it" : "Plays it"}
        accessibilityState={{ selected: isHeard }}
        onPress={() => {
          feel.touch();
          player.toggle(track.track_id, track.preview_url);
        }}
        style={({ pressed }) => [styles.tune, up !== undefined && styles.compared, pressed && styles.pressed]}
      >
        {place !== undefined && (
          <View style={up === undefined ? styles.place : styles.places}>
            <Words maxFontSizeMultiplier={1.2} style={[styles.number, isFirst && styles.first, color !== undefined && { color, fontWeight: "700" }]}>
              {place}
            </Words>
            {up !== undefined && place !== null && <Moved up={up} />}
          </View>
        )}
        {isMixed && <Cover url={track.cover_url} size={48} corner={4} />}
        <View style={styles.name}>
          <Words numberOfLines={1} style={[styles.title, isHeard && styles.heard]}>
            {track.title}
          </Words>
          {under !== undefined && (
            <Words kind="small" numberOfLines={1} style={isAhead && !isMixed ? styles.ahead : styles.quiet}>
              {under}
            </Words>
          )}
        </View>
        {isHeard && <Bars color={colors.lilac} />}
        {figure !== undefined && (
          <Words maxFontSizeMultiplier={1.2} style={styles.figure}>
            {figure}
          </Words>
        )}
      </Pressable>
      {onMore && (
        <Pressable accessibilityRole="button" accessibilityLabel={`More on ${track.title}`} onPress={() => onMore(row)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Icon name="more" size={22} color={colors.quiet} />
        </Pressable>
      )}
    </View>
  );
});

const comparedWith = (up: number | null) => (up === null ? "Not ranked there yet" : up === 0 ? "Same place" : `${plural(Math.abs(up), "place")} ${up > 0 ? "higher" : "lower"}`);

/** How many places higher or lower than in the other ranking. */
function Moved({ up }: { up: number | null }): ReactNode {
  if (up === null || up === 0) {
    return (
      <Words maxFontSizeMultiplier={1.2} style={[styles.moved, styles.quiet]}>
        {up === null ? "–" : "="}
      </Words>
    );
  }
  const color = up > 0 ? colors.rose : colors.fell;
  return (
    <View style={styles.by}>
      <Icon name={up > 0 ? "rose" : "fell"} size={12} width={3.4} color={color} />
      <Words maxFontSizeMultiplier={1.2} style={[styles.moved, { color }]}>
        {Math.abs(up)}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingRight: 4 },
  /** Without the three dots, which have their own margin. */
  alone: { paddingRight: SIDE - 6 },
  lit: { backgroundColor: "rgba(255, 255, 255, 0.1)" },
  tune: { flex: 1, minWidth: 0, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 5, paddingLeft: SIDE, paddingRight: 6 },
  compared: { gap: 10, paddingLeft: 13 },
  pressed: { opacity: 0.6 },
  place: { width: 24 },
  places: { width: 38, alignItems: "center" },
  number: { fontWeight: "600", color: colors.quiet, fontVariant: ["tabular-nums"] },
  first: { fontWeight: "700", color: colors.text },
  by: { flexDirection: "row", alignItems: "center", gap: 1 },
  moved: { fontSize: 13, lineHeight: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  figure: { fontSize: 15.5, fontWeight: "600", color: colors.quiet, fontVariant: ["tabular-nums"], textAlign: "right" },
  name: { flex: 1, minWidth: 0 },
  title: { lineHeight: 22 },
  heard: { color: colors.heard },
  ahead: { color: colors.ahead },
  quiet: { color: colors.quiet },
  more: { width: 56, height: 50, alignItems: "center", justifyContent: "center" },
});
