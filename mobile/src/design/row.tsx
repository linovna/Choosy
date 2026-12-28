import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

interface RowProps {
  /** A cover, a face, or an icon. */
  before?: ReactNode;
  title: string;
  detail?: string;
  /** Under the detail: a bar. */
  under?: ReactNode;
  after?: ReactNode;
  /** At the end of the line, what has its own touch: a menu. */
  aside?: ReactNode;
  /** Said after the title and the detail, for what only shows: a bar, a record. */
  state?: string;
  /** In a long list. */
  isTight?: boolean;
  /** On a picture: a touch dims the line, where a ground would cut the picture. */
  isOver?: boolean;
  onPress?: () => void;
  /** As soon as the finger is there: to ask for what comes next. */
  onPressIn?: () => void;
  onLongPress?: () => void;
}

/** A line of a list: the whole of it answers. */
export function Row({ before, title, detail, under, after, aside, state, isTight = false, isOver = false, onPress, onPressIn, onLongPress }: RowProps) {
  const inside = (
    <>
      {before}
      <View style={styles.words}>
        <Words kind="strong" numberOfLines={1}>
          {title}
        </Words>
        {detail !== undefined && (
          <Words kind="small" quiet numberOfLines={1}>
            {detail}
          </Words>
        )}
        {under && <View style={styles.under}>{under}</View>}
      </View>
      {after}
    </>
  );
  if (aside) {
    return (
      <View style={styles.beside}>
        <View style={styles.words}>
          <Row {...{ before, title, detail, under, after, state, isTight, onPress, onPressIn, onLongPress }} />
        </View>
        <View style={styles.aside}>{aside}</View>
      </View>
    );
  }
  // Without anything to do, it is only read: a button that does not answer would be told as one that is off.
  if (!onPress && !onLongPress) {
    return (
      <View accessible={!after} style={[styles.row, isTight && styles.tight]}>
        {inside}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={state && [title, detail, state].filter(Boolean).join(", ")} onPress={onPress} onPressIn={onPressIn} onLongPress={onLongPress} style={({ pressed }) => [styles.row, isTight && styles.tight, pressed && (isOver ? styles.dim : styles.pressed)]}>
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 8, paddingHorizontal: SIDE },
  tight: { minHeight: 58, paddingVertical: 6 },
  pressed: { backgroundColor: colors.card },
  dim: { opacity: 0.6 },
  words: { flex: 1, minWidth: 0 },
  under: { marginTop: 6 },
  beside: { flexDirection: "row", alignItems: "center" },
  aside: { paddingRight: SIDE },
});
