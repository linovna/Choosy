import { use, useImperativeHandle, type ReactNode } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import Animated, { scrollTo, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnUI } from "react-native-worklets";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { colors, SIDE, soft, UNDER_BAR } from "@/design/theme";
import { Words } from "@/design/words";
import { PageScroll } from "@/pages/page-scroll";

/** The height of the title and its buttons, under the clock. */
const HEAD = 56;
/** A finger that moves less than this, in points, hesitates. */
const HESITATES = 6;

interface PageProps {
  title: string;
  buttons?: GlassButton[];
  onRefresh?: () => Promise<unknown>;
  isRefreshing?: boolean;
  children?: ReactNode;
}

/** One of the five pages: its title goes as one reads down, and comes back as soon as one goes up. */
export function Page({ title, buttons = [], onRefresh, isRefreshing = false, children }: PageProps) {
  const { top } = useSafeAreaInsets();
  const list = useAnimatedRef<Animated.ScrollView>();
  const last = useSharedValue(0);
  const away = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset: { y }, contentSize, layoutMeasurement }) => {
    const end = contentSize.height - layoutMeasurement.height;
    // Beyond both ends, it is the spring of the list that moves, not the finger.
    if (y < 0 || y > end) {
      if (y < 0) away.value = withTiming(0, { duration: 200 });
      return;
    }
    if (Math.abs(y - last.value) < HESITATES) return;
    away.value = withTiming(y > last.value && y > HEAD ? 1 : 0, { duration: 280, easing: soft });
    last.value = y;
  });
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: -HEAD * away.value }] }));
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

  return (
    <View style={styles.all}>
      <Animated.ScrollView
        ref={list}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: top + HEAD, paddingBottom: UNDER_BAR }}
        refreshControl={onRefresh && <RefreshControl refreshing={isRefreshing} onRefresh={() => void onRefresh()} tintColor={colors.text} progressViewOffset={top + HEAD} />}
      >
        {children}
      </Animated.ScrollView>
      <Animated.View style={[styles.head, { height: top + HEAD, paddingTop: top }, head]}>
        <Animated.View style={[styles.title, inHead]}>
          <Words kind="title">{title}</Words>
        </Animated.View>
        <Animated.View style={isHere}>{buttons.length > 0 && <GlassButtons buttons={buttons} />}</Animated.View>
      </Animated.View>
      {/* The clock is always read on the ground of the page. */}
      <View style={[styles.clock, { height: top }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  head: { position: "absolute", top: 0, left: 0, right: 0, paddingLeft: SIDE, paddingRight: 12, flexDirection: "row", alignItems: "center", backgroundColor: colors.page },
  title: { flex: 1 },
  clock: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.page },
});
