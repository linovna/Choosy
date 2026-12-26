import { use, useImperativeHandle, useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { RefreshControl, StyleSheet, useWindowDimensions, View, type RefreshControlProps } from "react-native";
import Animated, { scrollTo, type AnimatedRef, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { useInRoom } from "@/design/room";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { colors, SIDE, soft, UNDER_BAR } from "@/design/theme";
import { Words } from "@/design/words";
import { PageScroll } from "@/pages/page-scroll";

/** The height of the title and its buttons, under the clock. */
const HEAD = 56;
/** A finger that moves less than this, in points, hesitates. */
const HESITATES = 6;

interface PageProps {
  /** Without one, it begins right under the clock. */
  title?: string;
  buttons?: GlassButton[];
  onRefresh?: () => Promise<unknown>;
  isRefreshing?: boolean;
  /** In place of the title, which then stays: the field of a search, and what closes it. */
  head?: ReactNode;
  /** What it shows, or a list that takes these props, when it may be long. */
  children?: ReactNode | ((list: ListProps) => ReactNode);
  /** After everything else, told whether one has come down to it. */
  end?: (isSeen: boolean) => ReactNode;
}

type ListProps = Pick<ComponentProps<typeof Animated.ScrollView>, "onScroll" | "scrollEventThrottle" | "showsVerticalScrollIndicator" | "contentContainerStyle" | "keyboardDismissMode" | "keyboardShouldPersistTaps"> & {
  ref: AnimatedRef<never>;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/** One of the five pages: its title goes as one reads down, and comes back as soon as one goes up. */
export function Page({ title, buttons = [], onRefresh, isRefreshing = false, head: instead, children, end }: PageProps) {
  const { top } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const above = top + (title === undefined && instead === undefined ? 8 : HEAD);
  const list = useAnimatedRef<Animated.ScrollView>();
  const last = useSharedValue(0);
  const at = useSharedValue(0);
  const away = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset: { y }, contentSize, layoutMeasurement }) => {
    at.value = y;
    const bottom = contentSize.height - layoutMeasurement.height;
    // Beyond both ends, it is the spring of the list that moves, not the finger.
    if (y < 0 || y > bottom) {
      if (y < 0) away.value = withTiming(0, { duration: 200 });
      return;
    }
    if (Math.abs(y - last.value) < HESITATES) return;
    away.value = withTiming(y > last.value && y > HEAD ? 1 : 0, { duration: 280, easing: soft });
    last.value = y;
  });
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
    contentContainerStyle: [inRoom, { paddingTop: above, paddingBottom: UNDER_BAR }],
    refreshControl: onRefresh && <RefreshControl refreshing={isRefreshing} onRefresh={() => void onRefresh()} tintColor={colors.text} progressViewOffset={above} />,
  } as const;
  return (
    <View style={styles.all}>
      {typeof children === "function" ? (
        // Only handed to the list: nothing reads it here.
        // eslint-disable-next-line react-hooks/refs
        children({ ...scrolls, ref: list as never })
      ) : (
        <Animated.ScrollView ref={list} {...scrolls}>
          {children}
          {end && <End at={at}>{end}</End>}
        </Animated.ScrollView>
      )}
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
      {/* The clock is always read on the ground of the page. */}
      <View style={[styles.clock, { height: top }]} />
    </View>
  );
}

/** `at`: how far down the page is. */
function End({ at, children }: { at: SharedValue<number>; children: (isSeen: boolean) => ReactNode }) {
  const { height } = useWindowDimensions();
  const from = useSharedValue(Infinity);
  const [isSeen, setSeen] = useState(false);
  useAnimatedReaction(
    () => at.value + height > from.value,
    (now, before) => {
      if (now !== before) scheduleOnRN(setSeen, now);
    },
  );
  return <View onLayout={({ nativeEvent }) => from.set(nativeEvent.layout.y)}>{children(isSeen)}</View>;
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  head: { position: "absolute", top: 0, paddingLeft: SIDE, paddingRight: 12, flexDirection: "row", alignItems: "center", backgroundColor: colors.page },
  title: { flex: 1 },
  clock: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.page },
});
