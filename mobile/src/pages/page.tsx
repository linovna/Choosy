import { use, useImperativeHandle, useState, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, scrollTo, type AnimatedRef, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { useInRoom } from "@/design/room";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { Late, TURNING } from "@/design/late";
import { colors, SIDE, soft, UNDER_BAR } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { GLAD, Looking, LOOKS, LOWER, PULLED } from "@/mascot/looking";
import { PageScroll } from "@/pages/page-scroll";
import { useIsCurrent } from "@/pages/pager";

/** The height of the title and its buttons, under the clock. */
const HEAD = 56;
/** A finger that moves less than this, in points, hesitates. */
const HESITATES = 6;
/** Once pulled enough, a finger that trembles does not change it, in points. */
const TREMBLES = 8;
/** Slowly at first, to see the eyes go. */
const LEAVES = { duration: 340, easing: Easing.bezier(0.5, 0, 0.2, 1) };

interface PageProps {
  /** Without one, it begins right under the clock. */
  title?: string;
  buttons?: GlassButton[];
  /** Pulled down from its top. What is known stays in its place meanwhile. */
  onRefresh?: () => Promise<unknown>;
  /** A finger moves it. */
  onMoved?: () => void;
  /** In place of the title, which then stays: the field of a search, and what closes it. */
  head?: ReactNode;
  /** What it shows, or a list that takes these props, when it may be long. */
  children?: ReactNode | ((list: ListProps) => ReactNode);
  /** After everything else. */
  end?: ComponentType<PageEnd>;
}

export interface PageEnd {
  /** One has come down to it. */
  isSeen: boolean;
  /** How far the page is pulled beyond its end, in points, and whether a finger does it. */
  beyond: SharedValue<number>;
  isHeld: SharedValue<boolean>;
  /** Shows the end again, after it has grown. */
  toEnd: () => void;
}

type ListProps = Pick<ComponentProps<typeof Animated.ScrollView>, "onScroll" | "scrollEventThrottle" | "showsVerticalScrollIndicator" | "contentContainerStyle" | "keyboardDismissMode" | "keyboardShouldPersistTaps" | "scrollsToTop"> & {
  ref: AnimatedRef<never>;
};

/** One of the five pages: its title goes as one reads down, and comes back as soon as one goes up. */
export function Page({ title, buttons = [], onRefresh, onMoved, head: instead, children, end: EndOf }: PageProps) {
  const { top } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const above = top + (title === undefined && instead === undefined ? 8 : HEAD);
  const list = useAnimatedRef<Animated.ScrollView>();
  const last = useSharedValue(0);
  const at = useSharedValue(0);
  const beyond = useSharedValue(0);
  const isHeld = useSharedValue(false);
  const away = useSharedValue(0);
  const isCurrent = useIsCurrent();
  const canRefresh = onRefresh !== undefined;
  const hasMoved = onMoved !== undefined;
  const moved = () => onMoved?.();
  const [isPulled, setPulled] = useState(false);
  /** The finger has pulled enough: letting go refreshes. */
  const isReady = useSharedValue(false);
  /** From 0 to 1: the page stays lower, and the eyes look for what is new. */
  const lowered = useSharedValue(0);
  const refresh = async () => {
    setPulled(true);
    await Promise.allSettled([onRefresh?.(), new Promise((resolve) => setTimeout(resolve, LOOKS))]);
    setPulled(false);
    lowered.value = withDelay(GLAD, withTiming(0, LEAVES));
  };
  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset: { y }, contentSize, layoutMeasurement }) => {
      at.value = y;
      if (canRefresh && isHeld.value && lowered.value === 0) {
        const isEnough = y <= (isReady.value ? TREMBLES : 0) - PULLED;
        if (isEnough && !isReady.value) scheduleOnRN(feel.touch);
        isReady.value = isEnough;
      }
      const bottom = Math.max(0, contentSize.height - layoutMeasurement.height);
      beyond.value = Math.max(0, y - bottom);
      // Beyond both ends, it is the spring of the list that moves, not the finger.
      if (y < 0 || y > bottom) {
        if (y < 0) away.value = withTiming(0, { duration: 200 });
        return;
      }
      if (Math.abs(y - last.value) < HESITATES) return;
      away.value = withTiming(y > last.value && y > HEAD ? 1 : 0, { duration: 280, easing: soft });
      last.value = y;
    },
    onBeginDrag: () => {
      isHeld.value = true;
      if (hasMoved) scheduleOnRN(moved);
    },
    onEndDrag: () => {
      isHeld.value = false;
      if (!isReady.value) return;
      isReady.value = false;
      lowered.value = withTiming(1, { duration: 260, easing: soft });
      scheduleOnRN(refresh);
    },
  });
  // Not `RefreshControl`: with this version of React Native, it does not show.
  const lower = useAnimatedStyle(() => ({ transform: [{ translateY: LOWER * lowered.value }] }));
  const stays = instead !== undefined;
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: stays ? 0 : -HEAD * away.value }] }));
  const inHead = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  // Glass does not fade: it goes at once, behind the ground.
  const isHere = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.3 * away.value }] }));

  const register = use(PageScroll);
  useImperativeHandle(register, () => () => {
    scheduleOnUI(() => {
      "worklet";
      scrollTo(list, 0, 0, true);
    });
  });

  const scrolls = {
    onScroll,
    scrollEventThrottle: 16,
    showsVerticalScrollIndicator: false,
    keyboardDismissMode: "on-drag",
    keyboardShouldPersistTaps: "handled",
    // The clock goes back to the top of the only list that lets it.
    scrollsToTop: isCurrent,
    contentContainerStyle: [inRoom, { paddingTop: above, paddingBottom: UNDER_BAR }],
  } as const;
  return (
    <View style={styles.all}>
      {canRefresh && <Looking at={at} isHeld={isHeld} isReady={isReady} lowered={lowered} isBusy={isPulled} top={above} />}
      <Animated.View style={[styles.list, lower]}>
        {typeof children === "function" ? (
          // Only handed to the list: nothing reads it here.
          // eslint-disable-next-line react-hooks/refs
          children({ ...scrolls, ref: list as never })
        ) : (
          <Animated.ScrollView ref={list} {...scrolls}>
            {children}
            {EndOf && <End of={EndOf} at={at} beyond={beyond} isHeld={isHeld} toEnd={() => list.current?.scrollToEnd()} />}
          </Animated.ScrollView>
        )}
      </Animated.View>
      {above > top + 8 && <Animated.View style={[styles.head, inRoom, { height: top + HEAD, paddingTop: top }, head]}>
        {instead ?? (
          <>
            <Animated.View style={[styles.title, inHead]}>
              <Words kind="title">{title}</Words>
            </Animated.View>
            <Animated.View style={isHere}>{buttons.length > 0 && <GlassButtons buttons={buttons} />}</Animated.View>
          </>
        )}
      </Animated.View>}
      {/* On the line of the title, between it and the buttons; under what takes the whole line. */}
      {isCurrent && !isPulled && <Late top={title === undefined ? above + 4 : top + (HEAD - TURNING) / 2} />}
      {/* The clock is always read on the ground of the page. */}
      <View style={[styles.clock, { height: top }]} />
    </View>
  );
}

/** `at`: how far down the page is. */
function End({ of: Of, at, ...page }: Omit<PageEnd, "isSeen"> & { of: ComponentType<PageEnd>; at: SharedValue<number> }) {
  const { height } = useWindowDimensions();
  const from = useSharedValue(Infinity);
  const [isSeen, setSeen] = useState(false);
  useAnimatedReaction(
    () => at.value + height > from.value,
    (now, before) => {
      if (now !== before) scheduleOnRN(setSeen, now);
    },
  );
  return <View onLayout={({ nativeEvent }) => from.set(nativeEvent.layout.y)}><Of isSeen={isSeen} {...page} /></View>;
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  list: { flex: 1 },
  head: { position: "absolute", top: 0, paddingLeft: SIDE, paddingRight: 12, flexDirection: "row", alignItems: "center", backgroundColor: colors.page },
  title: { flex: 1 },
  clock: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.page },
});
