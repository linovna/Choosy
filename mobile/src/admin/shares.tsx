import { compact, percent } from "@choosy/shared/format";
import { StyleSheet, View } from "react-native";
import { Part } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

export interface Share {
  name: string;
  value: number;
  /** Written after the figure. */
  detail?: string;
  /** The figure in words, instead of its count. */
  text?: string;
  /** A part of the one above. */
  isInside?: boolean;
}

/** Shown one by one; the others together. */
const SHOWN = 10;

export function largest(shares: Share[]): Share[] {
  const others = shares.slice(SHOWN);
  if (others.length < 2) return shares;
  return [...shares.slice(0, SHOWN), { name: `${others.length} others`, value: others.reduce((sum, { value }) => sum + value, 0) }];
}

export const shareOf = (part: number, whole: number) => (whole > 0 ? percent(part / whole) : undefined);

/** Figures of the same kind, compared by their length. `of`: what a full bar is worth; the largest of them by default. */
export function Shares({ title, note, shares, of }: { title: string; note?: string; shares: Share[]; of?: number }) {
  const full = of ?? Math.max(...shares.map(({ value }) => value), 1);
  return (
    <Part title={title} note={note}>
      <View style={styles.all}>
        {shares.length === 0 && <Words quiet>Nobody yet.</Words>}
        {shares.map(({ name, value, detail, text, isInside }, i) => (
          <View key={`${i}-${name}`} accessible style={isInside && styles.inside}>
            <View style={styles.line}>
              <Words numberOfLines={1} style={styles.name}>
                {name}
              </Words>
              <Words kind="strong">{text ?? compact(value)}</Words>
              {detail && (
                <Words kind="small" quiet>
                  {detail}
                </Words>
              )}
            </View>
            <View style={styles.bar}>
              <View style={[styles.full, { width: `${Math.min(value / full, 1) * 100}%` }]} />
            </View>
          </View>
        ))}
      </View>
    </Part>
  );
}

const styles = StyleSheet.create({
  all: { gap: 14, paddingHorizontal: SIDE },
  inside: { paddingLeft: 18 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  name: { flex: 1, minWidth: 0 },
  bar: { height: 6, marginTop: 6, borderRadius: 3, overflow: "hidden", backgroundColor: colors.line },
  full: { height: "100%", borderRadius: 3, backgroundColor: colors.lilac },
});
