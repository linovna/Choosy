import type { RecordName } from "@choosy/shared/api";
import { percent } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { FIRST_SONGS } from "@/first/songs";
import { Record } from "@/records/record";

/** The room of a picture, in points: it is drawn for that, whatever the phone. */
const PICTURE = { width: 300, height: 250 };
const WIDEST = 480;

interface IntroPage {
  title: string;
  words: string;
  picture: ReactNode;
}

/** What Choosy is, before anything is asked: what it makes, and above all with whom. How a duel works is not said here: one practises right after. */
const pages = (): IntroPage[] => [
  { title: t("Your music, ranked by you"), words: t("Choosy finds out which songs of your albums and playlists you really prefer."), picture: <Ranking /> },
  { title: t("Win records"), words: t("The more you play, the more precise your ranking: it goes gold, platinum, then diamond."), picture: <Records /> },
  { title: t("Challenge your friends"), words: t("Send them an album: they rank it too, and you find out which songs divide you."), picture: <Divided /> },
  { title: t("Find who hears like you"), words: t("See who shares your taste, rank in groups, and discover what your friends love."), picture: <Friends /> },
];

/** Pages to turn with a finger or with the button. */
export function Intro({ onDone, children }: { onDone: () => void; /** Under the button. */ children: ReactNode }) {
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [at, setAt] = useState(0);
  const all = pages();
  const isLast = at === all.length - 1;
  const next = () => {
    if (isLast) return onDone();
    scroll.current?.scrollTo({ x: (at + 1) * width, animated: true });
    setAt(at + 1);
  };
  return (
    <View style={[styles.all, { paddingTop: top, paddingBottom: Math.max(bottom, 12) }]}>
      <View style={styles.head}>
        {!isLast && (
          <Pressable accessibilityRole="button" onPress={onDone} style={({ pressed }) => [styles.touch, pressed && styles.pressed]}>
            <Words quiet>{t("Skip")}</Words>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) => setAt(Math.round(nativeEvent.contentOffset.x / width))}
        style={styles.pages}
      >
        {all.map(({ title, words, picture }, i) => (
          // Those beside are not read.
          <View key={title} style={{ width }} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? "auto" : "no-hide-descendants"}>
            <Slide title={title} words={words} picture={picture} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {all.map(({ title }, i) => (
          <View key={title} style={[styles.dot, i === at && styles.on]} />
        ))}
      </View>
      <View style={SLIDE_FOOT}>
        <Button title={isLast ? t("Let’s go") : t("Next")} onPress={next} />
        {children}
      </View>
    </View>
  );
}

/** One thing said, under its picture: a page of the introduction, or a question that follows it. */
export function Slide({ title, words, picture }: IntroPage) {
  return (
    <View style={styles.page}>
      <View style={styles.picture} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {picture}
      </View>
      <View style={styles.words}>
        <Words kind="title" style={styles.title}>
          {title}
        </Words>
        <Words quiet style={styles.center}>
          {words}
        </Words>
      </View>
    </View>
  );
}

/** What one gets: a list, the first one in front. */
function Ranking() {
  return (
    <View style={styles.list}>
      {FIRST_SONGS.slice(1, 4).map(({ id, title, artist, cover }, i) => (
        <View key={id} style={[styles.song, { marginHorizontal: i * 12, opacity: 1 - i * 0.18 }]}>
          <Words maxFontSizeMultiplier={1} style={styles.number}>
            {i + 1}
          </Words>
          <Cover url={cover} size={48} corner={5} />
          <View style={styles.grows}>
            <Words kind="strong" maxFontSizeMultiplier={1} numberOfLines={1}>
              {title}
            </Words>
            <Words kind="small" quiet maxFontSizeMultiplier={1} numberOfLines={1}>
              {artist}
            </Words>
          </View>
        </View>
      ))}
    </View>
  );
}

/** The same three songs, as two friends rank them. */
const ORDERS = [
  { person: 4, order: [2, 1, 3] },
  { person: 11, order: [3, 1, 2] },
];
function Divided() {
  return (
    <View style={styles.sides}>
      {ORDERS.map(({ person, order }) => (
        <View key={person} style={styles.side}>
          <Face person={{ user_id: person, avatar_design: null }} size={64} />
          {order.map((at, i) => (
            <View key={at} style={styles.short}>
              <Words maxFontSizeMultiplier={1} style={styles.number}>
                {i + 1}
              </Words>
              <Cover url={FIRST_SONGS[at]!.cover} size={44} corner={5} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** In the order one wins them. */
const WON: RecordName[] = ["gold", "platinum", "diamond"];
const SLEEVE = 164;
const DISC = 150;
/** What shows of each one, beside the one before. */
const OUT = 44;
/** One ranking, and the records that come out of its sleeve, each further than the last. */
function Records() {
  return (
    <View style={styles.sleeve}>
      {WON.map((record, i) => (
        // The first one is in front.
        <View key={record} style={[styles.disc, { left: SLEEVE - DISC + (i + 1) * OUT, zIndex: WON.length - i }]}>
          <Record record={record} skin="classic" size={DISC} />
        </View>
      ))}
      <Cover url={FIRST_SONGS[1]!.cover} size={SLEEVE} corner={10} style={styles.front} />
    </View>
  );
}

function Friends() {
  return (
    <View style={styles.friends}>
      <View style={styles.beside}>
        <Face person={{ user_id: 4, avatar_design: null }} size={112} />
        <View style={styles.over}>
          <Face person={{ user_id: 11, avatar_design: null }} size={112} />
        </View>
      </View>
      <View style={styles.score}>
        <Words kind="heading" maxFontSizeMultiplier={1}>
          {percent(0.82)}
        </Words>
        <Words kind="small" quiet maxFontSizeMultiplier={1}>
          {t("the same taste")}
        </Words>
      </View>
    </View>
  );
}

/** The buttons under a slide. */
export const SLIDE_FOOT = { width: "100%", maxWidth: WIDEST, alignSelf: "center", paddingHorizontal: SIDE, gap: 4 } as const;

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  head: { height: 44, alignItems: "flex-end", paddingHorizontal: 8 },
  touch: { minHeight: 44, paddingHorizontal: 14, justifyContent: "center" },
  pressed: { opacity: 0.6 },
  pages: { flex: 1 },
  page: { flex: 1, alignItems: "center", justifyContent: "center", gap: 28, paddingHorizontal: SIDE },
  picture: { ...PICTURE, flexShrink: 1, alignItems: "center", justifyContent: "center" },
  words: { gap: 10, maxWidth: WIDEST - 2 * SIDE },
  title: { textAlign: "center", fontSize: 32, lineHeight: 36 },
  center: { textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.empty },
  on: { width: 22, backgroundColor: colors.text },
  list: { alignSelf: "stretch", gap: 10 },
  song: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 16, backgroundColor: colors.card },
  number: { width: 22, textAlign: "center", fontSize: 20, lineHeight: 24, fontWeight: "700" },
  grows: { flex: 1, minWidth: 0 },
  beside: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  sides: { flexDirection: "row", gap: 28 },
  side: { alignItems: "center", gap: 8 },
  short: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingLeft: 8, paddingRight: 12, borderRadius: 14, backgroundColor: colors.card },
  sleeve: { width: SLEEVE + WON.length * OUT, height: SLEEVE, justifyContent: "center" },
  disc: { position: "absolute", borderRadius: DISC, boxShadow: "0 0 14px rgba(0, 0, 0, 0.55)" },
  front: { zIndex: 9, boxShadow: "0 0 18px rgba(0, 0, 0, 0.6)" },
  friends: { alignItems: "center", gap: 18 },
  over: { marginLeft: -18, borderRadius: 60, borderWidth: 4, borderColor: colors.page },
  score: { alignItems: "center", paddingVertical: 10, paddingHorizontal: 22, borderRadius: 20, backgroundColor: colors.card },
});
