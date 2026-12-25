import { useLine, type DuelLine, type LineAnswer } from "@choosy/shared/duel-line";
import kept from "expo-sqlite/kv-store";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Icon, type IconName } from "@/design/icon";
import { spring } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { releaseSound } from "@/device/player";
import type { Side } from "@/duel/card";
import { Deck } from "@/duel/deck";
import { GOAL_HEIGHT } from "@/duel/goal";

/** How long the result stays, in ms, for whoever does not swipe before: time to read it, and to say "much better". */
const RESULT = 1100;
const STRONG_RESULT = 1200;
/** A swipe down on the top of this many points leaves. */
const LEAVES = 90;

const LEARNT = "duel-learnt";
let isLearnt = kept.getItemSync(LEARNT) !== null;

const HEAD = 56;
/** Under the card: what it changed, and the other answers. */
const REST = 240;

/** The place of a card, square, on this screen. */
export function useCardSize() {
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const size = Math.min(width - 20, height - top - 316, 560);
  return { size, top: top + 60 + Math.max(0, (height - top - 60 - REST - size) / 2) };
}

interface ScreenProps {
  line: DuelLine;
  title: ReactNode;
  /** One quiet line under the title. Until one has chosen once, how to do it is there instead. */
  about?: string | null;
  /** Under the card. `outcome`: the answer whose result is on screen. */
  under: (outcome: LineAnswer | null) => ReactNode;
  hasArtists: boolean;
  /** Behind everything. */
  cover: string | null | undefined;
  /** What takes the place of the duels for a while: a pause, a record. */
  over?: ReactNode;
}

/** The duels over the whole screen, wherever they come from. */
export function DuelScreen({ line, title, about, under, hasArtists, cover, over }: ScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, top } = useCardSize();
  const { duel, outcome, answers, isPaused, error } = useLine(line);
  const [knows, setKnows] = useState(isLearnt);

  useEffect(() => {
    line.open();
    return () => {
      line.close();
      releaseSound();
    };
  }, [line]);

  // The result goes by itself. "Much better" starts its time again.
  const verdict = outcome?.verdict;
  const answeredId = outcome?.duel.id;
  useEffect(() => {
    if (answeredId === undefined || !verdict) return;
    if (verdict === "D") return line.goOn();
    const timer = setTimeout(line.goOn, verdict.endsWith("+") ? STRONG_RESULT : RESULT);
    return () => clearTimeout(timer);
  }, [answeredId, verdict, line]);

  const choose = useCallback((side: Side, isStrong: boolean) => {
    if (!isStrong) feel.touch();
    if (!isLearnt) {
      isLearnt = true;
      kept.setItemSync(LEARNT, "yes");
      setKnows(true);
    }
    const { duel } = line.get();
    const chosen = duel && [duel.track_a, duel.track_b][side]!.track.title;
    if (chosen) AccessibilityInfo.announceForAccessibility(isStrong ? `${chosen}, much better` : chosen);
    line.decide(side ? (isStrong ? "B+" : "B") : isStrong ? "A+" : "A");
  }, [line]);
  const insist = useCallback(() => {
    const isDone = line.insist();
    if (isDone) feel.choice();
    return isDone;
  }, [line]);

  const pulled = useSharedValue(0);
  const pull = Gesture.Pan()
    .activeOffsetY(8)
    .failOffsetX([-20, 20])
    .onUpdate(({ translationY }) => pulled.set(Math.max(0, translationY)))
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > LEAVES || velocityY > 900) scheduleOnRN(router.back);
      else pulled.set(withSpring(0, spring));
    });
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: pulled.value }] }));

  const waits = !duel && !error;
  return (
    <Animated.View style={[styles.all, place]}>
      <Haze url={cover} />
      <View style={[styles.deck, { top, width: size, height: size, marginLeft: -size / 2 }]}>
        <Deck
          size={size}
          line={line}
          isEmpty={isPaused && !!over}
          hasArtists={hasArtists}
          isHint={!knows}
          onChoose={choose}
          onInsist={insist}
        />
        {waits && <ActivityIndicator size="large" style={StyleSheet.absoluteFill} />}
        {error && !duel && (
          <View style={[StyleSheet.absoluteFill, styles.error]}>
            <Words style={styles.center}>{error.message}</Words>
            <Button title="Try again" kind="calm" onPress={line.tryAgain} />
          </View>
        )}
      </View>
      <View style={[styles.under, { top: top + size + 18, width: size, marginLeft: -size / 2 }]} pointerEvents="none">
        {duel && under(outcome)}
      </View>
      <Low bottom={Math.max(insets.bottom - 4, 16)}>
        <Round icon="undo" name="Undo" isOff={answers.length === 0} onPress={() => (feel.touch(), line.undo())} />
        <Round icon="equal" name="Equal" isOff={!duel || !!outcome} onPress={() => (feel.touch(), line.decide("D"))} />
        <Round icon="skip" name="Skip" isOff={!duel || !!outcome} onPress={() => (feel.touch(), line.decide("S"))} />
      </Low>
      <GestureDetector gesture={pull}>
        <View style={[styles.strip, { height: insets.top + HEAD, paddingTop: insets.top }]}>
          <GlassButtons buttons={[{ icon: "down", label: "Back", onPress: router.back }]} />
          <View style={styles.names}>
            {title}
            {!!(knows ? about : true) && (
              <Words kind="small" quiet numberOfLines={1}>
                {knows ? about : "Tap to listen, swipe to choose"}
              </Words>
            )}
          </View>
          <View style={styles.balance} />
        </View>
      </GestureDetector>
      {over}
    </Animated.View>
  );
}

function Low({ bottom, children }: { bottom: number; children: ReactNode }) {
  return <View style={[styles.low, { bottom }]}>{children}</View>;
}

function Round({ icon, name, isOff, onPress }: { icon: IconName; name: string; isOff: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled: isOff }} disabled={isOff} onPress={onPress} style={[styles.answer, isOff && name === "Undo" && styles.off]}>
      {({ pressed }) => (
        <>
          <View style={[styles.round, pressed && styles.pressed]}>
            <Icon name={icon} />
          </View>
          <Words maxFontSizeMultiplier={1.2} style={styles.name}>
            {name}
          </Words>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  deck: { position: "absolute", left: "50%" },
  error: { alignItems: "center", justifyContent: "center", gap: 20, padding: 24 },
  center: { textAlign: "center" },
  under: { position: "absolute", left: "50%", height: GOAL_HEIGHT },
  strip: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  names: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  balance: { width: 44 },
  low: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 28 },
  answer: { width: 88, alignItems: "center", gap: 5 },
  off: { opacity: 0.35 },
  round: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: "#38343f", boxShadow: "inset 0 0.5px 0 rgba(255, 255, 255, 0.3)" },
  pressed: { backgroundColor: "#55505e" },
  name: { fontSize: 13, lineHeight: 16, fontWeight: "600" },
});
