import type { Playlist } from "@choosy/shared/api";
import { useLine, type DuelLine } from "@choosy/shared/duel-line";
import { normalize } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useIsFocused, useRouter } from "expo-router";
import { useNavigationState } from "expo-router/react-navigation";
import { useEffect, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Button } from "@/design/button";
import { GlassButtons } from "@/design/glass";
import { Haze } from "@/design/haze";
import { Icon, type IconName } from "@/design/icon";
import { colors, spring } from "@/design/theme";
import { Words } from "@/design/words";
import { useAwake } from "@/device/awake";
import { feel } from "@/device/feel";
import { usePlayingTrackId, useSound } from "@/device/player";
import { useAnswers } from "@/duel/answers";
import { Deck } from "@/duel/deck";
import { Fact, type FactOf } from "@/duel/fact";
import { Climb, GOAL_HEIGHT, useClimb } from "@/duel/goal";
import { Hesitation, useHesitation } from "@/duel/hesitation";
import { useReminder } from "@/duel/lessons";
import { useMusic, useMusicAhead } from "@/duel/music";
import { Reminder } from "@/duel/reminder";
import { StrongTip, useStrongTip } from "@/duel/strong-tip";
import { backToPages, goBack, useGoBack } from "@/pages/go-home";

/** Pulled down by this many points, or this fast, in points a second, the screen leaves. */
const LEAVES = 90;
const FAST = 900;
/** Further than a card needs to follow a finger to the side: what goes down on a card is not a choice that starts badly. */
const PULLS = 16;

export const HEAD = 56;
/** What is touched at the top of the duels goes on above its words. */
export const UPPER = { paddingTop: 22, marginTop: -22 };
/** Under the card: what it changed, and the other answers. */
const REST = 240;

/** What the eyes need between the title and the card, in points. */
const EYES_ROOM = 34;

/** On its own, a song is best known by its album, and when it came out; the name of an album that has that of the song says nothing more. */
const albumOf: FactOf = ({ title, album }, year) => [plain(album) !== plain(title) && album, year].filter(Boolean).join(", ") || null;
const plain = (text: string) => normalize(text.replace(/\s*[([].*$/, ""));

/** The place of a card, square, on this screen. */
export function useCardSize() {
  const { width, height } = useWindowDimensions();
  const { top, left, right } = useSafeAreaInsets();
  const size = Math.min(width - left - right - 20, height - top - 316, 560);
  return { size, top: top + 60 + Math.max(0, (height - top - 60 - REST - size) / 2) };
}

/** The screen follows the finger down, and leaves once it is let go far enough. */
export function usePull(leave: () => void, isOn = true) {
  const pulled = useSharedValue(0);
  // From anywhere: the very top of the phone belongs to the notices of the system.
  const pull = Gesture.Pan()
    .enabled(isOn)
    .activeOffsetY(PULLS)
    .failOffsetX([-PULLS, PULLS])
    .onUpdate(({ translationY }) => pulled.set(Math.max(0, translationY - PULLS)))
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > LEAVES || velocityY > FAST) scheduleOnRN(leave);
      else pulled.set(withSpring(0, spring));
    });
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: pulled.value }] }));
  return { pull, place };
}

interface ScreenProps {
  line: DuelLine;
  title: ReactNode;
  /** One quiet line under the title. Until one has chosen once, how to do it is there instead. */
  about?: ReactNode;
  /** Under the card, except while the last answer changes the ranking there. */
  under: ReactNode;
  /** What is said of a song while it is heard. */
  factOf?: FactOf;
  hasArtists: boolean;
  /** Behind everything. */
  cover: string | null | undefined;
  /** What takes the place of the duels for a while: a pause, a record. */
  over?: ReactNode;
}

/** The duels over the whole screen, wherever they come from. */
export function DuelScreen({ line, title, about, under, factOf = albumOf, hasArtists, cover, over }: ScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, top } = useCardSize();
  const { duel, outcome, answers, isPaused, error } = useLine(line);
  const { knows, choose, answer } = useAnswers(line, { isWhole: true });

  // Under another screen, such as the ranking it opens, it waits as it is.
  const isFocused = useIsFocused();
  useSound(isFocused);
  useEffect(() => (isFocused ? line.open() : undefined), [isFocused, line]);
  useMusic(line, isFocused && !over);
  useMusicAhead(line, isFocused && !!over);
  const stay = useAwake(isFocused && !over);

  const climb = useClimb(answers);
  const isStrongTold = useStrongTip() && isFocused && !over;
  const isHesitating = useHesitation(isFocused && !over && !outcome ? duel?.id : undefined) && !isStrongTold;
  const reminder = useReminder();
  const isReminded = reminder !== null && isFocused && !over;
  const hasTip = isStrongTold || isReminded || isHesitating;

  const playing = usePlayingTrackId();
  const heard = duel?.track_a.track.track_id === playing ? 0 : duel?.track_b.track.track_id === playing ? 1 : null;
  const song = heard === null ? null : [duel!.track_a.track, duel!.track_b.track][heard]!;
  const hasRoom = top - insets.top - HEAD > EYES_ROOM;

  const { pull, place } = usePull(useGoBack());

  const waits = !duel && !error;
  const second = knows ? about : t("Tap to listen, swipe to choose");
  return (
    <GestureDetector gesture={pull}>
      <Animated.View style={[styles.all, place]} onTouchStart={stay}>
        <Haze url={cover} />
        <View pointerEvents="box-none" style={[styles.free, { left: insets.left, right: insets.right }]}>
          <View style={[styles.deck, { top, width: size, height: size, marginLeft: -size / 2 }]}>
            <Deck
              size={size}
              line={line}
              isEmpty={isPaused && !!over}
              hasArtists={hasArtists}
              isHint={!knows}
              heard={hasRoom ? (isFocused && !over ? heard : null) : undefined}
              onChoose={choose}
            />
            {waits && <ActivityIndicator size="large" style={StyleSheet.absoluteFill} />}
            {error && !duel && (
              <View style={[StyleSheet.absoluteFill, styles.error]}>
                <Words style={styles.center}>{error.message}</Words>
                <Button title={t("Try again")} kind="calm" onPress={line.tryAgain} />
              </View>
            )}
          </View>
          <View style={[styles.under, { top: top + size + 18, width: size, marginLeft: -size / 2 }]} pointerEvents="box-none">
            {isStrongTold ? <StrongTip /> : isReminded ? <Reminder of={reminder} /> : isHesitating ? <Hesitation /> : duel && (climb ? <Climb key={climb.of} {...climb} /> : under)}
            {song && !outcome && <Fact key={song.track_id} song={song} factOf={factOf} isHidden={!!climb || hasTip} />}
          </View>
          <Low bottom={Math.max(insets.bottom - 4, 16)}>
            <Round icon="undo" name={t("Undo")} isOff={answers.length === 0} isDim={answers.length === 0} onPress={() => (feel.touch(), line.undo())} />
            <Round icon="equal" name={t("Equal")} isUndone={duel?.undone === "D" && !outcome} isOff={!duel || !!outcome} isDim={!duel} onPress={() => answer("D")} />
            <Round icon="skip" name={t("Skip")} isUndone={duel?.undone === "S" && !outcome} isOff={!duel || !!outcome} isDim={!duel} onPress={() => answer("S")} />
          </Low>
          <View style={[styles.strip, { height: insets.top + HEAD, paddingTop: insets.top }]}>
            <View style={styles.balance} />
            <View style={styles.names}>
              {title}
              {typeof second === "string" ? (
                <Words kind="small" quiet numberOfLines={1}>
                  {second}
                </Words>
              ) : (
                second
              )}
            </View>
            <View style={styles.balance} />
          </View>
        </View>
        {over}
        {/* Over a pause and a record too. The title leads to the ranking: this leads out, to the page that one had left. */}
        <View pointerEvents="box-none" style={[styles.out, { top: insets.top, left: insets.left + 12 }]}>
          <GlassButtons buttons={[{ icon: "back", label: t("Back"), onPress: () => backToPages(router) }]} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/** Whether the page of this ranking is right under the duels. */
export function useIsOverRanking(id: number) {
  return useNavigationState(({ routes }) => {
    const under = routes[routes.map(({ name }) => name).lastIndexOf("duel/[id]") - 1];
    return under?.name === "ranking/[id]/index" && Number((under.params as { id?: string } | undefined)?.id) === id;
  });
}

/** The name of what a duel comes from: a touch leaves the duels for the page of its ranking. `isUnder`: another button. `isBack`: this page is right under. */
export function RankingName({ playlist: { playlist_id: id, title }, isUnder = false, isBack = false }: { playlist: Pick<Playlist, "playlist_id" | "title">; isUnder?: boolean; isBack?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={t("Opens its ranking")}
      onPress={() => (isBack ? goBack(router) : router.replace({ pathname: "/ranking/[id]", params: { id } }))}
      style={({ pressed }) => [styles.opens, isUnder ? styles.lower : styles.upper, pressed && styles.dim]}
    >
      <Words kind={isUnder ? "small" : "strong"} quiet={isUnder} numberOfLines={1} style={styles.shrinks}>
        {isUnder ? t("From {title}", { title }) : title}
      </Words>
      <Icon name="next" size={isUnder ? 13 : 15} width={2.4} color={colors.quiet} />
    </Pressable>
  );
}

export function Low({ bottom, children }: { bottom: number; children: ReactNode }) {
  return <View style={[styles.low, { bottom }]}>{children}</View>;
}

/** `isDim`: not while a card leaves, where they would blink. `isUndone`: the answer just taken back. */
export function Round({ icon, name, isUndone = false, isOff, isDim, onPress }: { icon: IconName; name: string; isUndone?: boolean; isOff: boolean; isDim: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityValue={isUndone ? { text: t("Your choice") } : undefined} accessibilityState={{ disabled: isOff }} disabled={isOff} onPress={onPress} style={[styles.answer, isDim && styles.off]}>
      {({ pressed }) => (
        <>
          <View style={[styles.round, isUndone && styles.undone, pressed && styles.pressed]}>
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
  /** Between what the system keeps at the sides. */
  free: { position: "absolute", top: 0, bottom: 0 },
  deck: { position: "absolute", left: "50%" },
  error: { alignItems: "center", justifyContent: "center", gap: 20, padding: 24 },
  center: { textAlign: "center" },
  under: { position: "absolute", left: "50%", height: GOAL_HEIGHT },
  strip: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  out: { position: "absolute", height: HEAD, justifyContent: "center" },
  names: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  balance: { width: 44 },
  opens: { flexDirection: "row", alignItems: "center", gap: 3, maxWidth: "100%", paddingHorizontal: 10 },
  // Two names one over the other: the place that a finger needs is above the first one and under the second one.
  upper: UPPER,
  lower: { paddingTop: 2, paddingBottom: 23, marginBottom: -23 },
  shrinks: { flexShrink: 1 },
  dim: { opacity: 0.6 },
  low: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 28 },
  answer: { width: 88, alignItems: "center", gap: 5 },
  off: { opacity: 0.35 },
  round: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: "#38343f", boxShadow: "inset 0 0.5px 0 rgba(255, 255, 255, 0.3)" },
  undone: { borderWidth: 2, borderColor: colors.text },
  pressed: { backgroundColor: "#55505e" },
  name: { fontSize: 13, lineHeight: 16, fontWeight: "600" },
});
