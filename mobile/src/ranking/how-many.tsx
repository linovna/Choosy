import type { Playlist } from "@choosy/shared/api";
import { compact } from "@choosy/shared/format";
import { peopleRank } from "@choosy/shared/versions";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { Bubble, TIP, useBubble } from "@/ranking/bubble";

const ICON = 19;
/** How far the bubble starts before the icon. */
const BEFORE = 14;

/** How many people rank a music, from two on: a touch says it in words. `isOnlyAsked`: never by itself, something else is explained under it. */
export function HowMany({ people, kind, isOnlyAsked = false }: { people: number; kind: Playlist["kind"]; isOnlyAsked?: boolean }) {
  const isThere = people > 1;
  const { isOpen, toggle, close } = useBubble("people", isThere && !isOnlyAsked);
  if (!isThere) return null;
  const words = peopleRank(people, kind);
  return (
    <View style={styles.line}>
      <Pressable
        accessibilityRole="text"
        accessibilityLabel={words}
        hitSlop={12}
        onPress={() => {
          feel.touch();
          toggle();
        }}
        style={styles.count}
      >
        <Icon name="people" size={ICON} color={colors.quiet} />
        <Words quiet style={styles.number}>
          {compact(people)}
        </Words>
      </Pressable>
      {isOpen && <Bubble words={words} place={styles.bubble} tip={{ left: BEFORE + (ICON - TIP) / 2 }} onClose={close} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // As wide as the words above, which the bubble may take.
  line: { alignSelf: "stretch", zIndex: 1 },
  count: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6 },
  number: { fontVariant: ["tabular-nums"] },
  bubble: { top: "100%", left: -BEFORE, right: 0, marginTop: 10 },
});
