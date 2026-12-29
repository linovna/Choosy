import { t } from "@choosy/shared/i18n";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

interface PartProps {
  title: string;
  /** At the left of the title: who it is about. */
  before?: ReactNode;
  note?: string;
  /** At the right of the title: the way to the rest, or to one more. The whole line opens it. `label`: when the title is shortened. */
  more?: { title: string; label?: string; icon?: "next" | "plus"; onPress: () => void };
  children: ReactNode;
}

/** A part of a page, under its heading. */
export function Part({ title, before, note, more, children }: PartProps) {
  const heading = (
    <Words kind="heading" style={styles.title}>
      {title}
    </Words>
  );
  return (
    <View style={styles.part}>
      {more ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${more.label ?? more.title}`} onPress={more.onPress} style={({ pressed }) => [styles.head, pressed && styles.dim]}>
          {heading}
          <View style={styles.more}>
            {more.icon === "plus" && <Icon name="plus" size={16} color={colors.quiet} />}
            <Words quiet style={styles.moreWords}>
              {more.title}
            </Words>
            {more.icon !== "plus" && <Icon name="next" size={18} color={colors.quiet} />}
          </View>
        </Pressable>
      ) : (
        <View style={[styles.head, before !== undefined && styles.level]}>
          {before}
          {heading}
          {note && (
            <Words kind="small" quiet numberOfLines={1} style={styles.note}>
              {note}
            </Words>
          )}
        </View>
      )}
      {children}
    </View>
  );
}

/** Things that go on to the side: always more than the screen holds. */
export function Shelf({ gap = 14, children }: { gap?: number; children: ReactNode }) {
  return (
    <ScrollView horizontal scrollsToTop={false} showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.shelf, { gap }]}>
      {children}
    </ScrollView>
  );
}

export const TILE_CORNER = 26;
/** The bottom of a tile, under a sharp picture. Lighter than the page, whatever the cover: a dark one would have no end. */
export const LOW = "rgba(255, 255, 255, 0.11)";

/** A block with the colours of a cover: the whole of it opens something, unless it holds something to do. */
export function Tile({ url, onPress, style, children, ...rest }: Omit<PressableProps, "style" | "children"> & { url: string | null | undefined; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const inside = (
    <>
      {url && <Haze url={url} />}
      {children}
    </>
  );
  if (!onPress) return <View style={[styles.tile, style]}>{inside}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} {...rest} style={({ pressed }) => [styles.tile, style, pressed && styles.pressed]}>
      {inside}
    </Pressable>
  );
}

/** One line that waits for an answer, on a ground of its own, above a list. */
export const Alone = ({ children }: { children: ReactNode }) => <View style={styles.alone}>{children}</View>;

/** Drawn as a button inside something that is one as a whole. */
export function Pill({ title }: { title: string }) {
  return (
    <View style={styles.pill}>
      <Words kind="strong" style={styles.dark}>
        {title}
      </Words>
    </View>
  );
}

/** The place of a part whose title is not known yet. */
export function PartToCome() {
  return (
    <View style={styles.part} accessibilityLabel={t("Loading")} accessible>
      <View style={styles.titleToCome} />
      <View style={styles.coversToCome}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.coverToCome} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleToCome: { width: 150, height: 22, marginHorizontal: SIDE, borderRadius: 11, backgroundColor: colors.raised },
  coversToCome: { flexDirection: "row", gap: 12, paddingHorizontal: SIDE, overflow: "hidden" },
  coverToCome: { width: 150, height: 150, borderRadius: 8, backgroundColor: colors.raised },
  part: { paddingTop: 34 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 12, paddingHorizontal: SIDE, paddingBottom: 12 },
  level: { alignItems: "center" },
  note: { maxWidth: "45%" },
  title: { flex: 1 },
  more: { flexDirection: "row", alignItems: "center", gap: 3 },
  moreWords: { fontSize: 15.5, fontWeight: "600" },
  dim: { opacity: 0.6 },
  shelf: { paddingHorizontal: SIDE },
  tile: { marginHorizontal: 16, borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  alone: { marginTop: 4, marginBottom: 12, marginHorizontal: 16, paddingVertical: 6, borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  pressed: { transform: [{ scale: 0.98 }] },
  pill: { alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: 18, borderRadius: 99, backgroundColor: colors.text },
  dark: { color: colors.page },
});
