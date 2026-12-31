import type { Verdict } from "@choosy/shared/api";
import type { LineAnswer, LineDuel } from "@choosy/shared/duel-line";
import { drawTitles, LINE, PARTS_GAP, TITLE_ROOM, type TitleDrawn } from "@choosy/shared/duel-title";
import { t } from "@choosy/shared/i18n";
import type { PlayerState } from "@choosy/shared/player";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from "react-native-reanimated";
import { Sounding } from "@/design/bars";
import { onClock, swing } from "@/design/clock";
import { Icon } from "@/design/icon";
import { soft, TITLE_FONT } from "@/design/theme";
import { Words } from "@/design/words";
import { usePreviewStatus } from "@/device/player";
import { useCoverImage } from "@/duel/covers";
import { ListeningEyes } from "@/duel/listening-eyes";
import { CardPicture, cornerOf } from "@/duel/picture";
import { isFlipped as isFlippedOf, LEAN } from "@/duel/seam";

export type Side = 0 | 1;
/** `now`: on top, one can choose. `behind`: waits. Otherwise it leaves, towards the song chosen, or up when none was. */
export type Place = "now" | "behind" | "to-0" | "to-1" | "away";

/** How far the finger goes, in points: the songs begin to part, one is chosen, it is much better. */
export const CHOOSE = 40;
export const STRONG = 160;
/** From there, the song that is left is dark. */
const WHOLE = 190;
/** What the finger moves the seam by, in % of the width. */
const PUSHED = 34;
/** Where the seam goes, in % of the width, for a card pulled this far, in points. */
const pushedBy = (x: number) => {
  "worklet";
  return -Math.max(-1, Math.min(1, x / WHOLE)) * PUSHED;
};
const SLIP = 12;

/** Around the titles, in points: their place in the corner, the sign of the song that is heard, the artist under them. */
const HIGH = 26;
const GAP = 8;
const NOTE = 20;
const ARTIST = { line: 19, grows: 1.2 };
/** On a page, next to the same title on the whole screen: the picture keeps its room. */
const ON_PAGE = 0.66;
/** What is left empty between two titles that meet in the middle. */
const APART = 8;

/** How the next card comes forward. */
const FORWARD = { stiffness: 210, damping: 19, mass: 0.9 } as const;

interface CardProps {
  duel: LineDuel;
  size: number;
  /** When it is not square. */
  height?: number;
  /** At the top of a larger card, which has its corners: only its seam moves. */
  isInside?: boolean;
  place: Place;
  /** The answer given to it, while it shows its result. */
  outcome: LineAnswer | null;
  /** Where the finger is, in points from where it started. Only the card on top follows it. */
  drag: SharedValue<number>;
  /** Where the finger let go, from 0 to 1 each way. */
  spot: SharedValue<{ x: number; y: number }>;
  /** An album has one artist, which is not written twice. */
  hasArtists: boolean;
  /** Shows once how to choose. */
  isHint?: boolean;
  /** Where the eyes have room over it: the side that they hear, and how many times they were touched. */
  eyes?: { heard: Side | null; pokes: number };
  onListen: (side: Side) => void;
  onChoose: (side: Side, isStrong: boolean) => void;
}

export function DuelCard({ duel, size, height = size, isInside = false, place, outcome, drag, spot, hasArtists, isHint = false, eyes, onListen, onChoose }: CardProps) {
  const sides = [duel.track_a, duel.track_b] as const;
  const covers: [ReturnType<typeof useCoverImage>, ReturnType<typeof useCoverImage>] = [useCoverImage(sides[0].track.cover_url), useCoverImage(sides[1].track.cover_url)];
  const statuses = [usePreviewStatus(sides[0].track.track_id), usePreviewStatus(sides[1].track.track_id)] as const;
  const heard = statuses.map((status) => status === "playing" || status === "loading");
  const [titleA, titleB] = [sides[0].track.title, sides[1].track.title];
  // Only one song is heard at a time.
  const taken = size - height + 2 * HIGH + NOTE + GAP + APART + (hasArtists ? 2 * (GAP + ARTIST.line * ARTIST.grows) : 0);
  const largest = isInside ? ON_PAGE : 1;
  const titles = useMemo(() => drawTitles([titleA, titleB], size, taken, largest), [titleA, titleB, size, taken, largest]);
  const corner = isInside ? 0 : cornerOf(height);
  const isFlipped = isFlippedOf(duel.id);
  const isStill = useReducedMotion();
  const { verdict } = outcome ?? {};
  const won: Side | null = verdict === "A" || verdict === "A+" ? 0 : verdict === "B" || verdict === "B+" ? 1 : null;
  const isStrong = verdict === "A+" || verdict === "B+";

  /** 0 behind, 1 on top. */
  const front = useSharedValue(place === "behind" ? 0 : 1);
  /** Once an answer is given, the card no longer follows the finger, which may already be on the next one. */
  const isLoose = useSharedValue(false);
  const own = useSharedValue(0);
  const thrown = useSharedValue(0);
  const x = useDerivedValue(() => (isLoose.value ? own.value : drag.value * Math.max(0, Math.min(1, front.value))));
  const seamWon = useSharedValue(50);
  const isWon = useSharedValue(false);
  const seam = useDerivedValue(() => (isWon.value ? seamWon.value : 50 + pushedBy(x.value)));
  const slip = useSharedValue(place === "behind" ? 0 : SLIP);
  /** Which song is heard: the light is on it. */
  const lit = [useSharedValue(1), useSharedValue(1)] as const;
  const beat = [useSharedValue(1), useSharedValue(1)] as const;
  /** The strike of "much better", from 0 to 1. */
  const struck = useSharedValue(0);
  const ring = useSharedValue(0);
  const flash = useDerivedValue(() => (struck.value < 0.22 ? struck.value / 0.22 : 1 - (struck.value - 0.22) / 0.78));

  const lightOf = (side: Side) => () => {
    "worklet";
    const lost = isWon.value ? 0 : Math.max(0, Math.min(1, (side ? -x.value : x.value) / WHOLE));
    return (1 - lost * 0.75) * lit[side].value * (won === side ? 1 + 0.5 * flash.value : 1);
  };
  const colourOf = (side: Side) => () => {
    "worklet";
    const lost = isWon.value ? 0 : Math.max(0, Math.min(1, (side ? -x.value : x.value) / WHOLE));
    return (1 - lost * 0.8) * (won === side ? 1 + 0.5 * flash.value : 1);
  };
  const zoomOf = (side: Side) => () => {
    "worklet";
    return beat[side].value * (won === side ? 1 + 0.16 * flash.value : 1);
  };
  const light: [SharedValue<number>, SharedValue<number>] = [useDerivedValue(lightOf(0)), useDerivedValue(lightOf(1))];
  const colour: [SharedValue<number>, SharedValue<number>] = [useDerivedValue(colourOf(0)), useDerivedValue(colourOf(1))];
  const zoom: [SharedValue<number>, SharedValue<number>] = [useDerivedValue(zoomOf(0)), useDerivedValue(zoomOf(1))];

  /** Where the seam meets the top edge, in % of the width: between the two songs. */
  const over = useDerivedValue(() => 50 + (isFlipped ? -LEAN : LEAN) + pushedBy(x.value));

  // Its place in the pile.
  const isLeaving = place !== "now" && place !== "behind";
  useEffect(() => {
    if (place === "now") {
      front.set(isStill ? 1 : withSpring(1, FORWARD));
      slip.set(withTiming(SLIP, { duration: 500, easing: soft }));
    }
    if (place === "behind") {
      front.set(isStill ? 0 : withSpring(0, FORWARD));
      slip.set(withTiming(0, { duration: 300 }));
    }
    if (isLeaving) {
      isLoose.set(true);
      thrown.set(withTiming(1, { duration: place === "away" || isStill ? 220 : 320, easing: place === "away" ? Easing.out(Easing.quad) : Easing.bezier(0.5, 0, 0.8, 0.6) }));
    }
  }, [place, isLeaving, isStill, front, slip, isLoose, thrown]);

  // The picture of the winner becomes whole again.
  useEffect(() => {
    if (won === null) return;
    own.set(drag.get());
    seamWon.set(50 + pushedBy(drag.get()));
    isLoose.set(true);
    isWon.set(true);
    drag.set(0);
    own.set(withSpring(0, FORWARD));
    slip.set(withTiming(0, { duration: 500, easing: soft }));
    seamWon.set(withTiming(won ? -20 : 120, { duration: 320, easing: soft }));
  }, [won, drag, own, seamWon, isLoose, isWon, slip]);

  useEffect(() => {
    if (!isStrong) return;
    struck.set(isStill ? 0 : withSequence(withTiming(0.0001, { duration: 0 }), withTiming(1, { duration: 700, easing: soft })));
    ring.set(isStill ? 0 : withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 800, easing: Easing.linear })));
  }, [isStrong, isStill, struck, ring]);

  // One that is heard beats, not before, and the other one steps back.
  const [first, second] = heard;
  const playing = statuses[0] === "playing" ? 0 : statuses[1] === "playing" ? 1 : null;
  useEffect(() => {
    const ends: (() => void)[] = [];
    for (const side of [0, 1] as const) {
      const isHeard = side ? second : first;
      const isOther = side ? first : second;
      lit[side].set(withTiming(isOther && !isHeard && won === null ? 0.55 : 1, { duration: 300 }));
      if (playing === side && !isStill) ends.push(onClock((ms) => beat[side].set(1 + 0.022 * swing(ms, 520))));
      else beat[side].set(withTiming(1, { duration: 200 }));
    }
    return () => ends.forEach((end) => end());
    // The values of a card stay the same as long as it lives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, second, playing, won, isStill]);

  useEffect(() => {
    if (!isHint || isStill) return;
    const ease = Easing.inOut(Easing.quad);
    drag.set(withDelay(900, withSequence(withTiming(-62, { duration: 450, easing: ease }), withTiming(62, { duration: 600, easing: ease }), withTiming(0, { duration: 450, easing: ease }))));
    return () => cancelAnimation(drag);
  }, [isHint, isStill, drag]);

  const side = isInside ? 0 : place === "to-1" ? 1 : place === "to-0" ? -1 : 0;
  const moved = useAnimatedStyle(() => {
    const strike = struck.value === 0 ? 1 : struck.value < 0.12 ? 1 - 0.045 * (struck.value / 0.12) : struck.value < 0.34 ? 0.955 + 0.065 * ((struck.value - 0.12) / 0.22) : 1.02 - 0.02 * ((struck.value - 0.34) / 0.66);
    return {
      opacity: isStill || (isLeaving && side === 0) ? 1 - thrown.value : 1,
      transform: isInside ? [] : [
        { translateX: (isStill ? 0 : x.value * 0.3) + (isStill ? 0 : thrown.value * side * 1.35 * size) },
        { translateY: -26 * (1 - front.value) - (side === 0 && !isStill ? 30 * thrown.value : 0) },
        { rotate: isStill ? "0deg" : `${x.value * 0.03 + thrown.value * side * 20}deg` },
        { scale: (0.93 + 0.07 * front.value) * strike * (side === 0 ? 1 - 0.1 * thrown.value : 1) },
      ],
    };
  });
  const shade = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - Math.min(1, front.value)) }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, front.value * 2 - 1) }));

  return (
    <Animated.View
      style={[styles.card, { width: size, height, borderRadius: corner }, !isInside && styles.lifted, moved]}
      pointerEvents="box-none"
      accessibilityElementsHidden={place !== "now" || outcome !== null}
      importantForAccessibility={place === "now" && !outcome ? "auto" : "no-hide-descendants"}
    >
      {/* Before the picture, so behind it. */}
      {eyes && <ListeningEyes {...eyes} isChosen={place !== "now" || outcome !== null} won={won} size={size} over={over} />}
      <CardPicture size={size} height={height} isInside={isInside} covers={covers} isFlipped={isFlipped} look={{ seam, slip, light, colour, zoom, ring, spot }} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, words]}>
        {sides.map(({ track }, i) => (
          <Title
            key={i}
            side={i as Side}
            title={titles[i]!}
            artist={hasArtists ? track.artist : undefined}
            isLow={(i === 0) === isFlipped}
            status={statuses[i]!}
            isSilent={place === "now" && !outcome && !heard[i] && (statuses[i] === "error" || (duel.isAudible && !track.preview_url))}
            undone={place === "now" && !outcome && duel.undone?.[0] === "AB"[i] ? duel.undone : undefined}
            grows={won === i ? (isStrong ? 1.3 : 1.12) : 1}
            isLost={won !== null && won !== i}
          />
        ))}
        {/* What a screen reader finds: each song is heard on its own, and chosen on its own. */}
        {sides.map(({ track }, i) => (
          <View
            key={i}
            accessible
            accessibilityRole="button"
            accessibilityLabel={hasArtists ? `${track.title}, ${track.artist}` : track.title}
            accessibilityHint={heard[i] ? t("Stops the preview") : t("Plays a preview")}
            accessibilityState={{ selected: heard[i], busy: statuses[i] === "loading" }}
            accessibilityValue={duel.undone?.[0] === "AB"[i] ? { text: undoneIn(duel.undone!) } : undefined}
            accessibilityActions={[
              { name: "activate", label: heard[i] ? t("Stop") : t("Listen") },
              { name: "choose", label: t("Choose this one") },
              { name: "strong", label: t("Much better") },
            ]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => (actionName === "activate" ? onListen(i as Side) : onChoose(i as Side, actionName === "strong"))}
            style={[styles.half, { left: i ? "50%" : 0 }]}
          />
        ))}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, { borderRadius: corner }, shade]} />
    </Animated.View>
  );
}

const undoneIn = (verdict: Verdict) => (verdict.endsWith("+") ? t("Much better") : t("Your choice"));

interface TitleProps {
  side: Side;
  title: TitleDrawn;
  artist: string | undefined;
  /** At the bottom of its side. */
  isLow: boolean;
  status: PlayerState["status"];
  /** It cannot be heard: one still answers. */
  isSilent: boolean;
  /** The answer just taken back, if it was for this song. */
  undone: Verdict | undefined;
  grows: number;
  isLost: boolean;
}

function Title({ side, title: { name, more, size, moreSize, lines, moreLines }, artist, isLow, status, isSilent, undone, grows, isLost }: TitleProps) {
  const isStill = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => scale.set(isStill ? 1 : withSpring(grows, grows > 1.2 ? { stiffness: 260, damping: 11 } : FORWARD)), [grows, isStill, scale]);
  const grown = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const align = side ? "right" : "left";
  const note = (
    <View style={styles.note}>
      {undone && (
        <View style={styles.undone}>
          <Icon name="check" size={15} width={2.6} />
          <Words maxFontSizeMultiplier={1} style={styles.said}>
            {undoneIn(undone)}
          </Words>
        </View>
      )}
      <Sounding status={status} />
      {isSilent && (
        <Words maxFontSizeMultiplier={1} numberOfLines={1} style={[styles.said, styles.silent]}>
          {t("Cannot be heard for now")}
        </Words>
      )}
    </View>
  );
  return (
    <Animated.View
      // The side it is on says it.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.title,
        side ? styles.right : styles.left,
        isLow ? styles.low : styles.high,
        { transformOrigin: `${side ? "100%" : "0%"} ${isLow ? "100%" : "0%"}`, opacity: isLost ? 0 : 1 },
        grown,
      ]}
    >
      {isLow && note}
      <View style={styles.parts}>
        <Words maxFontSizeMultiplier={1} numberOfLines={lines} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.name, { fontSize: size, lineHeight: size * LINE.name, letterSpacing: -0.025 * size, textAlign: align }]}>
          {name}
        </Words>
        {more && (
          <Words maxFontSizeMultiplier={1} numberOfLines={moreLines} style={[styles.name, { fontSize: moreSize, lineHeight: moreSize * LINE.more, textAlign: align }]}>
            {more}
          </Words>
        )}
      </View>
      {artist && (
        <Words maxFontSizeMultiplier={ARTIST.grows} numberOfLines={1} style={[styles.artist, { textAlign: align }]}>
          {artist}
        </Words>
      )}
      {!isLow && note}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", transformOrigin: "50% 110%" },
  lifted: { boxShadow: "0 18px 50px rgba(0, 0, 0, 0.5)" },
  shade: { backgroundColor: "black" },
  half: { position: "absolute", top: 0, bottom: 0, width: "50%" },
  title: { position: "absolute", width: `${TITLE_ROOM * 100}%`, gap: GAP },
  left: { left: 22, alignItems: "flex-start" },
  right: { right: 22, alignItems: "flex-end" },
  high: { top: HIGH },
  low: { bottom: HIGH },
  parts: { maxWidth: "100%", gap: PARTS_GAP },
  name: { fontFamily: TITLE_FONT, textShadowColor: "rgba(0, 0, 0, 0.45)", textShadowRadius: 18, textShadowOffset: { width: 0, height: 2 } },
  artist: { fontSize: 15, lineHeight: ARTIST.line, fontWeight: "600", textShadowColor: "rgba(0, 0, 0, 0.6)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  note: { height: NOTE, flexDirection: "row", alignItems: "center", gap: 10, maxWidth: "100%" },
  undone: { flexDirection: "row", alignItems: "center", gap: 4 },
  said: { fontSize: 13.5, lineHeight: 18, fontWeight: "600", textShadowColor: "rgba(0, 0, 0, 0.6)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  silent: { flexShrink: 1, opacity: 0.8 },
});
