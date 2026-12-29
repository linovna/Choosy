import { t } from "@choosy/shared/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** Time to see where a step is, then to read it, in ms. */
const STAYS = 2800;

const steps = () => [
  { words: t("Touch your picture, at the top left"), screen: <Home /> },
  { words: t("Touch the share button, at the top right"), screen: <Profile /> },
  { words: t("Touch “Share link”"), screen: <ShareSheet /> },
  { words: t("Touch “Copy”"), screen: <SystemSheet /> },
];

/**
 * Where the link of a profile is in the app of Deezer: the four screens one goes through, as they were at the end of 2026, each cut to what
 * matters, one after the other, in a loop. A touch goes to the next one.
 * Drawn rather than photographed: a real screen shows someone, with their music and the people they write to.
 */
export function DeezerSteps() {
  const isStill = useReducedMotion();
  const [at, setAt] = useState(0);
  const all = steps();
  const { words, screen } = all[at]!;
  const next = () => setAt((now) => (now + 1) % all.length);
  useEffect(() => {
    if (isStill) return;
    const timer = setTimeout(() => setAt((now) => (now + 1) % 4), STAYS);
    return () => clearTimeout(timer);
  }, [isStill, at]);
  return (
    // Read at once, in full: what changes by itself cannot be followed by ear.
    <Pressable onPress={next} accessible accessibilityRole="text" accessibilityLabel={all.map((step, i) => `${i + 1}. ${step.words}`).join(". ")} style={styles.steps}>
      <View style={styles.phone}>
        <Animated.View key={at} entering={FadeIn.duration(260)} exiting={FadeOut.duration(180)} style={styles.screen}>
          {screen}
        </Animated.View>
      </View>
      {/* Always one line: what is under it does not move from one step to the next. */}
      <Words kind="strong" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={styles.words}>
        {`${at + 1}. ${words}`}
      </Words>
      <View style={styles.dots}>
        {all.map((step, i) => (
          <View key={step.words} style={[styles.dot, i === at && styles.on]} />
        ))}
      </View>
    </Pressable>
  );
}

const FOUR = [0, 1, 2, 3];

function Home() {
  return (
    <>
      <View style={styles.bar}>
        <Target>
          <Someone size={34} />
        </Target>
        <View style={styles.grows} />
        <View style={styles.round} />
      </View>
      {[0, 1].map((row) => (
        <View key={row} style={styles.row}>
          {FOUR.map((n) => (
            <View key={n} style={styles.tile} />
          ))}
        </View>
      ))}
    </>
  );
}

function Profile() {
  return (
    <>
      <View style={styles.bar}>
        <View style={styles.round} />
        <View style={styles.grows} />
        <Target>
          <Icon name="send" size={25} />
        </Target>
        <View style={styles.round} />
      </View>
      <View style={styles.bar}>
        <View style={styles.picture}>
          <Someone size={60} isQuiet />
        </View>
        <View style={styles.names}>
          <View style={[styles.line, styles.name]} />
          <View style={[styles.line, styles.followers]} />
        </View>
      </View>
      <View style={styles.outline} />
    </>
  );
}

function ShareSheet() {
  return (
    <View style={[styles.sheet, styles.low]}>
      <View style={[styles.line, styles.heading]} />
      <Animated.View entering={ZoomIn.delay(350).duration(260)} style={styles.choice}>
        <Icon name="send" size={22} />
        <Words maxFontSizeMultiplier={1} numberOfLines={1} style={styles.said}>
          {t("Share link")}
        </Words>
      </Animated.View>
      <View style={[styles.line, styles.name]} />
      <View style={styles.code} />
    </View>
  );
}

function SystemSheet() {
  return (
    <View style={styles.sheet}>
      <View style={styles.row}>
        {FOUR.map((n) => (
          <View key={n} style={[styles.tile, styles.app]} />
        ))}
      </View>
      <View style={styles.rule} />
      <View style={styles.row}>
        <View style={styles.first}>
          <Target>
            <Icon name="copy" size={25} />
          </Target>
          <Words maxFontSizeMultiplier={1} numberOfLines={1} style={styles.under}>
            {t("Copy")}
          </Words>
        </View>
        {[1, 2, 3].map((n) => (
          <View key={n} style={styles.first}>
            <View style={[styles.round, styles.other]} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** What to touch: it comes a little after the rest, for the eyes to go there. */
const Target = ({ children }: { children: ReactNode }) => (
  <Animated.View entering={ZoomIn.delay(350).duration(260)} style={styles.target}>
    {children}
  </Animated.View>
);

/** A picture of nobody. */
function Someone({ size, isQuiet = false }: { size: number; isQuiet?: boolean }) {
  const backgroundColor = isQuiet ? colors.quiet : colors.text;
  return (
    <View style={[styles.someone, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={{ width: size * 0.38, height: size * 0.38, borderRadius: size, marginTop: size * 0.14, backgroundColor }} />
      <View style={{ width: size * 0.74, height: size * 0.6, borderRadius: size, marginTop: size * 0.08, backgroundColor }} />
    </View>
  );
}

const FAINT = "rgba(255, 255, 255, 0.16)";
const styles = StyleSheet.create({
  steps: { alignItems: "center", gap: 14 },
  phone: { width: "100%", maxWidth: 300, height: 200, borderRadius: 26, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, overflow: "hidden" },
  screen: { ...StyleSheet.absoluteFill, padding: 16, gap: 16 },
  words: { textAlign: "center" },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.empty },
  on: { width: 22, backgroundColor: colors.text },
  bar: { flexDirection: "row", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  grows: { flex: 1 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: FAINT },
  target: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  tile: { flex: 1, aspectRatio: 0.85, borderRadius: 8, backgroundColor: FAINT },
  someone: { alignItems: "center", overflow: "hidden" },
  picture: { borderRadius: 30, backgroundColor: FAINT },
  names: { flex: 1, gap: 11 },
  line: { height: 11, borderRadius: 6, backgroundColor: FAINT },
  name: { width: "50%" },
  followers: { width: "80%" },
  outline: { height: 30, borderRadius: 10, borderWidth: 1.5, borderColor: FAINT },
  sheet: { flex: 1, margin: -16, padding: 18, gap: 16, backgroundColor: colors.raised },
  low: { marginTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  heading: { alignSelf: "center", width: "40%" },
  choice: { height: 50, marginHorizontal: -6, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 15, backgroundColor: colors.purple },
  said: { flex: 1, fontSize: 18, lineHeight: 23, fontWeight: "600" },
  code: { alignSelf: "center", width: 60, height: 60, borderRadius: 6, backgroundColor: FAINT },
  app: { aspectRatio: 1, borderRadius: 14 },
  rule: { height: 1, backgroundColor: FAINT },
  first: { flex: 1, alignItems: "center", gap: 5 },
  other: { marginTop: 5 },
  under: { width: 70, textAlign: "center", fontSize: 13, lineHeight: 16, fontWeight: "600" },
});
