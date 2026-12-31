import { tn } from "@choosy/shared/format";
import { t, type Phrase } from "@choosy/shared/i18n";
import { useMe, useWaiting } from "@choosy/shared/queries";
import { sayNewSkins, useNewSkins } from "@choosy/shared/wardrobe";
import { useIsFocused } from "expo-router";
import { createContext, startTransition, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type NamedExoticComponent } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useInRoom, useRoom } from "@/design/room";
import { Badge } from "@/design/badge";
import { Face } from "@/design/face";
import { Glass } from "@/design/glass";
import { Icon, type IconName } from "@/design/icon";
import { BAR, colors } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { lessons } from "@/duel/lessons";
import { PageScroll, type ScrollToTop } from "@/pages/page-scroll";
import { PagesHint } from "@/pages/pages-hint";

export interface PageOf {
  id: string;
  title: Phrase;
  /** Null: my face. */
  icon: IconName | null;
  /** Where one finds those who wait for me: its icon has their number. */
  waits?: "answers" | "people";
  /** Where my skins are: its icon has the number of those just won. */
  hasSkins?: boolean;
  Page: ComponentType | NamedExoticComponent;
}

/** Goes to one of the pages from another one. */
export const OpenPage = createContext<(id: string) => void>(() => undefined);

/** Whether the page this is in is the one on screen. */
const IsCurrent = createContext(true);
export const useIsCurrent = () => use(IsCurrent);
/** The page is on screen, and no other screen is over it. */
export function useIsShown() {
  const isFocused = useIsFocused();
  return useIsCurrent() && isFocused;
}

/** The pages side by side. A swipe goes from one to the next, each keeps its place, and the bar follows the finger. */
export function Pager({ pages, first }: { pages: PageOf[]; /** The `id` of the one to open on: the first one without it. */ first?: string }) {
  const { width } = useWindowDimensions();
  const pager = useAnimatedRef<Animated.ScrollView>();
  const [opening] = useState(() => Math.max(0, pages.findIndex(({ id }) => id === first)));
  const [current, setCurrent] = useState(opening);
  const [drawn, draw] = useDrawn(pages.length, opening);
  // Between two pages while the finger moves: 1.5 is halfway from the second to the third.
  const place = useSharedValue(opening);
  const follow = useAnimatedScrollHandler(({ contentOffset: { x } }) => {
    place.value = x / width;
  });
  useAnimatedReaction(
    () => Math.round(place.value),
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(setCurrent, now);
    },
  );
  /** A page touched in the bar, then held back by a finger on its way, is not the one it stops on. */
  const stop = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => setCurrent(Math.round(nativeEvent.contentOffset.x / width));
  const toTop = useMemo(() => pages.map(() => ({ current: null as ScrollToTop | null })), [pages]);

  const open = useCallback(
    (index: number) => {
      feel.touch();
      draw(index);
      if (index === current) toTop[index]!.current?.();
      // Next to this one, it slides; further, the pages between would only pass by.
      else pager.current?.scrollTo({ x: index * width, animated: Math.abs(index - current) === 1 });
      setCurrent(index);
    },
    [current, toTop, draw, pager, width],
  );

  // A phone that unfolds: the same page stays in front.
  const before = useRef(width);
  useLayoutEffect(() => {
    if (before.current !== width) pager.current?.scrollTo({ x: current * width, animated: false });
    before.current = width;
  }, [width, current, pager]);

  /** The next page looks in, then goes back: one sees that it is there, beside this one. */
  const nudge = useCallback(() => {
    const [from, to] = [current * width, (current + (current < pages.length - 1 ? PEEK : -PEEK)) * width];
    pager.current?.scrollTo({ x: to, animated: true });
    setTimeout(() => pager.current?.scrollTo({ x: from, animated: true }), 700);
  }, [current, width, pages.length, pager]);

  const openNamed = useCallback((id: string) => open(pages.findIndex((page) => page.id === id)), [open, pages]);

  return (
    <OpenPage value={openNamed}>
    <View style={styles.all}>
      {/* All of them stay in it. A pager made of native pages (`react-native-pager-view` 9) sometimes lost one, which stayed black. */}
      <Animated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollsToTop={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: opening * width, y: 0 }}
        scrollEventThrottle={16}
        onScroll={follow}
        onScrollBeginDrag={() => {
          lessons.pagesKnown();
          [current - 1, current + 1].forEach(draw);
        }}
        onMomentumScrollEnd={stop}
        style={styles.all}
      >
        {pages.map(({ id, Page }, i) => (
          <View key={id} style={{ width }} accessibilityElementsHidden={i !== current} importantForAccessibility={i === current ? "auto" : "no-hide-descendants"}>
            <PageScroll value={toTop[i]!}>
              <IsCurrent value={i === current}>{drawn.includes(i) && <Page />}</IsCurrent>
            </PageScroll>
          </View>
        ))}
      </Animated.ScrollView>
      <PagesBar pages={pages} current={current} place={place} onOpen={open} />
      <PagesHint onNudge={nudge} />
    </View>
    </OpenPage>
  );
}

/** How much of the next page looks in, of its width. */
const PEEK = 0.16;

/** The first page has the phone for itself until its pictures are there, in ms. */
const ALONE = 400;

/**
 * The pages that are drawn: the one it opens on, then the others one at a time while nothing else is asked. All at once, they would hold the
 * first one back. A finger does not wait for its turn.
 */
function useDrawn(count: number, opening: number) {
  const [drawn, setDrawn] = useState([opening]);
  const draw = useCallback((index: number) => setDrawn((all) => (index < 0 || index >= count || all.includes(index) ? all : [...all, index])), [count]);
  useEffect(() => {
    const next = Array.from({ length: count }, (_, i) => i).find((i) => !drawn.includes(i));
    if (next === undefined) return;
    const timer = setTimeout(() => requestIdleCallback(() => startTransition(() => draw(next))), drawn.length === 1 ? ALONE : 0);
    return () => clearTimeout(timer);
  }, [count, drawn, draw]);
  return [drawn, draw] as const;
}

interface PagesBarProps {
  pages: PageOf[];
  current: number;
  place: SharedValue<number>;
  onOpen: (index: number) => void;
}

const INNER = 4;

function PagesBar({ pages, current, place, onOpen }: PagesBarProps) {
  const width = useRoom();
  const { marginLeft } = useInRoom();
  const waiting = useWaiting();
  const { names: skins } = useNewSkins({ isOnlyTold: true });
  const { bottom } = useSafeAreaInsets();
  const each = (width - 2 * (BAR.side + INNER)) / pages.length;
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * each }] }));
  return (
    <Glass style={[styles.bar, { width: width - 2 * BAR.side, marginLeft: marginLeft + BAR.side, bottom: Math.max(BAR.bottom, bottom - 12) }]}>
      <Animated.View style={[styles.light, { width: each }, light]} />
      {pages.map(({ id, title, icon, waits, hasSkins }, i) => {
        const count = (waits && waiting?.[waits]) ?? 0;
        const won = hasSkins ? skins : [];
        const news = count > 0 ? tn(count, "{n} new", "{n} new") : won.length > 0 ? sayNewSkins(won) : undefined;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityLabel={t(title)} accessibilityState={{ selected: i === current }} accessibilityValue={news ? { text: news } : undefined} onPress={() => onOpen(i)} style={styles.tab}>
            <View>
              {icon ? <Icon name={icon} /> : <MyFace />}
              <Badge count={count + won.length} />
            </View>
            <Words maxFontSizeMultiplier={1} style={styles.name}>
              {t(title)}
            </Words>
          </Pressable>
        );
      })}
    </Glass>
  );
}

function MyFace() {
  const { data: me } = useMe();
  return me ? <Face person={me} size={25} /> : <View style={styles.nobody} />;
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  bar: { position: "absolute", height: BAR.height, borderRadius: BAR.height / 2, padding: INNER, flexDirection: "row" },
  light: { position: "absolute", left: INNER, top: INNER, bottom: INNER, borderRadius: BAR.height / 2 - INNER, backgroundColor: "rgba(255, 255, 255, 0.15)" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  name: { fontSize: 11, lineHeight: 13, fontWeight: "600" },
  nobody: { width: 25, height: 25, borderRadius: 13, backgroundColor: colors.raised },
});
