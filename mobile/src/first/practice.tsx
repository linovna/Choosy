import { useLine } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Icon } from "@/design/icon";
import { colors, SIDE, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { useAwake } from "@/device/awake";
import { feel } from "@/device/feel";
import { player, useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { knowOthers, Others } from "@/duel/hesitation";
import { useMusic } from "@/duel/music";
import { HEAD, Low, Round, useCardSize, usePull } from "@/duel/screen";
import { HowFar, strongTip } from "@/duel/strong-tip";
import { PracticeLine } from "@/first/practice-line";

/** What one does, in this order: each step ends once it is done. */
const STEPS = ["listen", "choose", "strong", "others", "undo", "leave"] as const;
type Step = (typeof STEPS)[number];
const at = (step: Step) => STEPS.indexOf(step);

/** A few duels that do not count, to do once everything that a duel can do. `last`: what the button of the last step says. */
export function Practice({ last, onDone }: { last: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { size, top } = useCardSize();
  const [line] = useState(() => new PracticeLine());
  const { duel, answers } = useLine(line);
  const { choose, answer } = useAnswers(line, { isWhole: true, isPractice: true });
  const [now, setNow] = useState(0);
  const step = STEPS[now]!;
  /** The steps up to this one are done. Doing more than what is asked goes further. */
  const did = useCallback((done: Step) => setNow((before) => Math.max(before, at(done) + 1)), []);

  const isFocused = useIsFocused();
  useSound(isFocused);
  // The first song waits for a finger. Then they play by themselves, as in the duels that count.
  useMusic(line, isFocused && now > at("listen"));
  const stay = useAwake(isFocused);
  useEffect(() => player.subscribe(() => player.getState().status !== "idle" && player.getState().trackId !== null && did("listen")), [did]);

  const isOver = useRef(false);
  const leave = () => {
    if (isOver.current) return;
    isOver.current = true;
    // What was done here is not explained again: only what stays unused is, much later.
    if (now > at("strong")) strongTip.known();
    if (now > at("others")) knowOthers();
    onDone();
  };
  const { pull, place } = usePull(leave, step === "leave");

  const b = (words: ReactNode) => <Words kind="strong">{words}</Words>;
  const said: Record<Step, [title: string, under: ReactNode]> = {
    listen: [t("Touch a cover to hear it"), t("Touch it again to stop.")],
    choose: [t("Swipe towards the one you prefer"), t("The other song goes dark.")],
    strong: [t("Much better? Swipe further"), <HowFar />],
    others: [t("Can’t decide?"), <Others />],
    undo: [t("Changed your mind?"), t("<b>Undo</b> brings the last duel back.", { b })],
    leave: [t("To leave, pull the screen down"), t("The arrow at the top does it too. What you answered is always saved.")],
  };
  const [title, under] = said[step];
  useEffect(() => AccessibilityInfo.announceForAccessibilityWithOptions(title, { queue: true }), [title]);

  return (
    <GestureDetector gesture={pull}>
      <Animated.View style={[styles.all, place]} onTouchStart={stay}>
        <Haze url={duel?.track_a.track.cover_url} />
        <View pointerEvents="box-none" style={[styles.free, { left: insets.left, right: insets.right }]}>
          <View style={[styles.deck, { top, width: size, height: size, marginLeft: -size / 2 }]}>
            <Deck
              size={size}
              line={line}
              hasArtists
              isHint={step === "choose"}
              onChoose={(side, isStrong) => {
                choose(side, isStrong);
                did(isStrong ? "strong" : "choose");
              }}
            />
          </View>
          <View pointerEvents="none" style={[styles.under, { top: top + size + 18, width: size, marginLeft: -size / 2 }]}>
            <Animated.View key={step} entering={FadeInDown.duration(320).easing(soft)} exiting={FadeOut.duration(150)} style={styles.said}>
              <Words kind="strong" maxFontSizeMultiplier={1.2} style={styles.center}>
                {title}
              </Words>
              {step === "strong" || step === "others" ? (
                under
              ) : (
                <Words quiet maxFontSizeMultiplier={1.2} style={styles.center}>
                  {under}
                </Words>
              )}
            </Animated.View>
          </View>
          {/* Each button comes with the step that explains it. A result still on screen does not hold them. */}
          {now >= at("others") && step !== "leave" && (
            <Low bottom={Math.max(insets.bottom - 4, 16)}>
              {now >= at("undo") && <Round icon="undo" name={t("Undo")} isOff={answers.length === 0} isDim={answers.length === 0} onPress={() => (feel.touch(), line.undo(), did("undo"))} />}
              <Round icon="equal" name={t("Equal")} isOff={false} isDim={false} onPress={() => (line.goOn(), answer("D"), did("others"))} />
              <Round icon="skip" name={t("Skip")} isOff={false} isDim={false} onPress={() => (line.goOn(), answer("S"), did("others"))} />
            </Low>
          )}
          {step === "leave" && (
            <Animated.View entering={FadeIn.delay(500)} style={[styles.last, { bottom: Math.max(insets.bottom, 16) }]}>
              <Button title={last} onPress={leave} />
            </Animated.View>
          )}
          <View style={[styles.head, { height: insets.top + HEAD, paddingTop: insets.top }]}>
            <View style={styles.end}>{step === "leave" && <GlassButtons buttons={[{ icon: "back", label: t("Back"), onPress: leave }]} />}</View>
            <View style={styles.names}>
              <Words kind="strong" numberOfLines={1}>
                {t("Practice duels")}
              </Words>
              <View style={styles.dots} accessible accessibilityLabel={t("Step {step} of {all}", { step: now + 1, all: STEPS.length })}>
                {STEPS.map((name, i) => (
                  <View key={name} style={[styles.dot, i <= now && styles.done]} />
                ))}
              </View>
            </View>
            <View style={[styles.end, styles.right]}>
              {step !== "leave" && (
                <Pressable accessibilityRole="button" accessibilityLabel={t("Skip the practice")} onPress={leave} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
                  <Icon name="cross" size={22} color={colors.quiet} />
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  free: { position: "absolute", top: 0, bottom: 0 },
  deck: { position: "absolute", left: "50%" },
  under: { position: "absolute", left: "50%" },
  said: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 10, paddingHorizontal: 8 },
  center: { textAlign: "center" },
  last: { position: "absolute", left: SIDE, right: SIDE },
  head: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12, flexDirection: "row", alignItems: "center" },
  end: { width: 44 },
  right: { alignItems: "flex-end" },
  names: { flex: 1, alignItems: "center", gap: 7 },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 16, height: 4, borderRadius: 2, backgroundColor: colors.empty },
  done: { backgroundColor: colors.text },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
});
