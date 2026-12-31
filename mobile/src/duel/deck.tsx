import { useLine, type Answerable, type LineAnswer, type LineDuel } from "@choosy/shared/duel-line";
import { t } from "@choosy/shared/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { player } from "@/device/player";
import { CHOOSE, DuelCard, STRONG, type Place, type Side } from "@/duel/card";
import { lessons } from "@/duel/lessons";
import { sideAt } from "@/duel/seam";

/** In points: before that, the finger only hesitates. */
const HESITATES = 8;
/** A quick flick is enough: this far, in points, and this fast, in points a second. */
const FLICK = 18;
const FAST = 350;
/** From there, in ms, the finger holds the cover rather than touching it. */
const HOLDS = 350;
/** How long a card takes to leave. */
const LEAVES = 380;

interface DeckProps {
  size: number;
  /** When it is not square. */
  height?: number;
  /** At the top of a larger card, where it stays in place. */
  isInside?: boolean;
  line: Answerable;
  /** Nothing on screen for now, such as during a pause. */
  isEmpty?: boolean;
  /** The next card does not show behind: in small, it only blurs the edge of this one. */
  isAlone?: boolean;
  hasArtists: boolean;
  isHint?: boolean;
  /** Where the eyes have room to come over the card: the side that they hear. */
  heard?: Side | null;
  /** Always the same function. */
  onChoose: (side: Side, isStrong: boolean) => void;
}

interface Leaving {
  duel: LineDuel;
  outcome: LineAnswer | null;
  place: Place;
}

/** Where a card goes once it is answered. */
function wayOut(outcome: LineAnswer | null): Place {
  const side = outcome?.verdict[0];
  return side === "A" ? "to-0" : side === "B" ? "to-1" : "away";
}

/** The pile of cards: the duel, the next one behind, and the last one as it leaves. */
export function Deck({ size, height = size, isInside, line, isEmpty = false, isAlone = false, hasArtists, isHint, heard, onChoose }: DeckProps) {
  const { duel, behind, outcome } = { ...useLine(line), ...(isEmpty && { duel: undefined, behind: undefined }) };
  const drag = useSharedValue(0);
  const spot = useSharedValue({ x: 0.5, y: 0.5 });
  /** 0: nothing yet. 1: chosen. 2: much better. */
  const step = useSharedValue(0);
  const [told, setTold] = useState<0 | 1 | 2>(0);
  const [towards, setTowards] = useState<Side>(0);
  const [isFast, setFast] = useState(false);

  // A card that was on top and no longer is leaves. After "Undo", it waits behind again, or its duel is back as another card.
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const [last, setLast] = useState<{ duel: LineDuel | undefined; outcome: LineAnswer | null }>({ duel, outcome });
  if (last.duel?.id !== duel?.id || last.outcome !== outcome) {
    const gone = last.duel;
    if (gone && gone.id !== duel?.id && gone.id !== behind?.id && !isSamePair(gone, duel))
      setLeaving((all) => [...all, { duel: gone, outcome: last.outcome, place: wayOut(last.outcome) }]);
    setLast({ duel, outcome });
  }
  const leavingIds = leaving.map((card) => card.duel.id).join();
  useEffect(() => {
    if (!leavingIds) return;
    const timer = setTimeout(() => setLeaving((all) => all.filter((card) => !leavingIds.split(",").includes(String(card.duel.id)))), LEAVES);
    return () => clearTimeout(timer);
  }, [leavingIds]);

  // A gesture may come before the last answer is drawn: what it does depends on the line, not on what is drawn.
  const listen = useCallback((side: Side) => {
    const { duel } = line.get();
    if (!duel) return;
    const { track_id, preview_url } = [duel.track_a, duel.track_b][side]!.track;
    feel.touch();
    player.toggle(track_id, preview_url);
  }, [line]);

  /** The music goes twice as fast while a finger holds the cover, whichever side. Without any, that of this side starts. */
  const hold = useCallback((side: Side | null) => {
    setFast(side !== null);
    player.setFast(side !== null);
    if (side === null) return;
    lessons.held();
    const { status } = player.getState();
    if (status === "playing" || status === "loading") feel.touch();
    else listen(side);
  }, [listen]);
  useEffect(() => () => player.setFast(false), []);

  /** How many times the eyes were touched. */
  const [pokes, setPokes] = useState(0);
  const poke = useCallback(() => setPokes((n) => n + 1), []);

  // The same from one drawing to the next: another one would cut the swipe that goes on.
  const gesture = useMemo(() => {
    const show = (at: 0 | 1 | 2, side: Side) => {
      setTold(at);
      setTowards(side);
      if (at === 1) feel.touch();
      if (at === 2) feel.choice();
    };
    /** A new swipe while the result still shows: whoever is in a hurry does not wait. */
    const begin = () => line.goOn();
    const choose = (side: Side, isStrong: boolean) => {
      setTold(0);
      if (!line.get().duel || line.get().outcome) drag.set(withSpring(0));
      else onChoose(side, isStrong);
    };
    /** On a card that leaves, it comes too late for its song, and too soon for the next one. */
    const touch = (x: number, y: number) => {
      if (!line.get().outcome) listen(sideOf(x, y));
    };
    /** What is under the finger: the card that is drawn leans one way or the other. */
    const sideOf = (x: number, y: number) => sideAt({ x, y }, { size, height, duelId: line.get().duel?.id ?? 0 });
    const holdAt = (x: number, y: number) => hold(sideOf(x, y));
    const swipe = Gesture.Pan()
      .activeOffsetX([-HESITATES, HESITATES])
      .failOffsetY([-24, 24])
      .onStart(() => {
        scheduleOnRN(begin);
      })
      .onUpdate(({ translationX: x }) => {
        drag.set(x);
        const at = Math.abs(x) > STRONG ? 2 : Math.abs(x) > CHOOSE ? 1 : 0;
        if (at !== step.get()) {
          step.set(at);
          scheduleOnRN(show, at, x > 0 ? 1 : 0);
        }
      })
      .onEnd(({ translationX: x, velocityX, x: atX, y: atY }) => {
        const isFlick = Math.abs(x) > FLICK && Math.abs(velocityX) > FAST && Math.sign(velocityX) === Math.sign(x);
        spot.set({ x: Math.max(0, Math.min(1, atX / size)), y: Math.max(0, Math.min(1, atY / height)) });
        if (Math.abs(x) > CHOOSE || isFlick) scheduleOnRN(choose, x > 0 ? 1 : 0, Math.abs(x) > STRONG);
        else drag.set(withSpring(0, { stiffness: 260, damping: 18 }));
      })
      .onFinalize((_, isSuccess) => {
        step.set(0);
        if (!isSuccess) drag.set(withTiming(0, { duration: 150 }));
        scheduleOnRN(show, 0, 0);
      });
    const tap = Gesture.Tap()
      .maxDuration(HOLDS)
      .maxDistance(HESITATES)
      .onEnd(({ x, y }) => {
        // Nothing is above the card but the eyes.
        if (y < 0) {
          scheduleOnRN(poke);
          return;
        }
        spot.set({ x: x / size, y: y / height });
        scheduleOnRN(touch, x, y);
      });
    const press = Gesture.LongPress()
      .minDuration(HOLDS)
      .maxDistance(HESITATES)
      .onStart(({ x, y }) => {
        scheduleOnRN(holdAt, x, y);
      });
    // A finger that rests moves a little, and `press` stops there: only this one knows when it leaves.
    const lift = Gesture.Manual()
      .onTouchesUp((_, state) => {
        state.fail();
      })
      .onFinalize(() => {
        scheduleOnRN(hold, null);
      });
    // Once the good part is found, the same finger chooses.
    return Gesture.Simultaneous(lift, press, Gesture.Race(swipe, tap));
  }, [size, height, line, listen, hold, poke, onChoose, drag, spot, step]);

  const cards = [...(behind && !isAlone ? [{ duel: behind, place: "behind" as Place, outcome: null }] : []), ...(duel ? [{ duel, place: "now" as Place, outcome }] : []), ...leaving];
  const { verdict } = outcome ?? {};
  const isStrong = verdict?.endsWith("+") || told === 2;
  // Until one has chosen once, "This one" would not say which.
  const nameOfThis = isHint && duel ? [duel.track_a, duel.track_b][towards]!.track.title : t("This one");
  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width: size, height }}>
        {cards.map((card) => (
          <DuelCard
            key={card.duel.id}
            {...card}
            size={size}
            height={height}
            isInside={isInside}
            drag={drag}
            spot={spot}
            hasArtists={hasArtists}
            isHint={isHint && card.place === "now"}
            eyes={heard === undefined || card.place === "behind" ? undefined : { heard: card.place === "now" ? heard : null, pokes }}
            onListen={listen}
            onChoose={onChoose}
          />
        ))}
        <Says words={isStrong ? t("Much better") : told === 1 ? nameOfThis : isFast ? t("Speed ×2") : null} isStrong={isStrong} />
      </View>
    </GestureDetector>
  );
}

const isSamePair = (a: LineDuel, b: LineDuel | undefined) => a.track_a.track.track_id === b?.track_a.track.track_id && a.track_b.track.track_id === b.track_b.track.track_id;

/** What letting go would answer, between both titles: next to one of them, it would seem to be about it. */
function Says({ words, isStrong }: { words: string | null; isStrong: boolean }) {
  const shown = useSharedValue(0);
  const [kept, setKept] = useState({ words, isStrong });
  if (words && (words !== kept.words || isStrong !== kept.isStrong)) setKept({ words, isStrong });
  useEffect(() => shown.set(words ? withSpring(1, { stiffness: 420, damping: 18 }) : withTiming(0, { duration: 160 })), [words, shown]);
  const place = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value), transform: [{ scale: 0.8 + 0.2 * shown.value }] }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.middle]} pointerEvents="none">
      <Animated.View style={[styles.says, kept.isStrong && styles.strong, place]}>
        <Words kind="strong" numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.said, kept.isStrong && styles.dark]}>
          {kept.words}
        </Words>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center" },
  says: { maxWidth: "80%", paddingVertical: 11, paddingHorizontal: 20, borderRadius: 99, backgroundColor: "rgba(15, 13, 19, 0.78)" },
  strong: { backgroundColor: colors.text },
  said: { textAlign: "center" },
  dark: { color: colors.page },
});
