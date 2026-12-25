import { useMe } from "@choosy/shared/queries";
import { useIsFocused } from "expo-router";
import { createContext, use, useCallback, useMemo, useRef, useState, type ComponentType } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import PagerView, { type PagerViewOnPageScrollEventData } from "react-native-pager-view";
import Animated, { useAnimatedStyle, useEvent, useSharedValue, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom, useRoom } from "@/design/room";
import { Face } from "@/design/face";
import { Glass } from "@/design/glass";
import { Icon, type IconName } from "@/design/icon";
import { BAR, colors } from "@/design/theme";
import { Words } from "@/design/words";
import { feel } from "@/device/feel";
import { PageScroll, type ScrollToTop } from "@/pages/page-scroll";

export interface PageOf {
  name: string;
  /** Null: my face. */
  icon: IconName | null;
  Page: ComponentType;
}

/** Goes to one of the pages from another one, by its name. */
export const OpenPage = createContext<(name: string) => void>(() => undefined);

/** Whether the page this is in is the one on screen. */
const IsCurrent = createContext(true);
/** The page is on screen, and no other screen is over it. */
export function useIsShown() {
  const isFocused = useIsFocused();
  return use(IsCurrent) && isFocused;
}

const Sliding = Animated.createAnimatedComponent(PagerView);

/** The pages side by side. A swipe goes from one to the next, each keeps its place, and the bar follows the finger. */
export function Pager({ pages, first }: { pages: PageOf[]; /** The one to open on, by its name: the first one without it. */ first?: string }) {
  const pager = useRef<PagerView>(null);
  const [opening] = useState(() => Math.max(0, pages.findIndex(({ name }) => name === first)));
  const [current, setCurrent] = useState(opening);
  // Between two pages while the finger moves: 1.5 is halfway from the second to the third.
  const place = useSharedValue(opening);
  const follow = useEvent<PagerViewOnPageScrollEventData>(
    ({ position, offset }) => {
      "worklet";
      place.value = position + offset;
    },
    ["onPageScroll"],
  );
  const toTop = useMemo(() => pages.map(() => ({ current: null as ScrollToTop | null })), [pages]);

  const open = useCallback(
    (index: number) => {
      feel.touch();
      if (index === current) toTop[index]!.current?.();
      // Next to this one, it slides; further, the pages between would only pass by.
      else if (Math.abs(index - current) === 1) pager.current?.setPage(index);
      else pager.current?.setPageWithoutAnimation(index);
    },
    [current, toTop],
  );

  const openNamed = useCallback((name: string) => open(pages.findIndex((page) => page.name === name)), [open, pages]);

  return (
    <OpenPage value={openNamed}>
    <View style={styles.all}>
      <Sliding ref={pager} style={styles.all} initialPage={opening} offscreenPageLimit={pages.length} // Reanimated gives the event unwrapped: the types of the pager do not know it.
        onPageScroll={follow as never} onPageSelected={({ nativeEvent }) => setCurrent(nativeEvent.position)}>
        {pages.map(({ name, Page }, i) => (
          <View key={name} collapsable={false} accessibilityElementsHidden={i !== current} importantForAccessibility={i === current ? "auto" : "no-hide-descendants"}>
            <PageScroll value={toTop[i]!}>
              <IsCurrent value={i === current}>
                <Page />
              </IsCurrent>
            </PageScroll>
          </View>
        ))}
      </Sliding>
      <PagesBar pages={pages} current={current} place={place} onOpen={open} />
    </View>
    </OpenPage>
  );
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
  const { bottom } = useSafeAreaInsets();
  const each = (width - 2 * (BAR.side + INNER)) / pages.length;
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * each }] }));
  return (
    <Glass style={[styles.bar, { width: width - 2 * BAR.side, marginLeft: marginLeft + BAR.side, bottom: Math.max(BAR.bottom, bottom - 12) }]}>
      <Animated.View style={[styles.light, { width: each }, light]} />
      {pages.map(({ name, icon }, i) => (
        <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: i === current }} onPress={() => onOpen(i)} style={styles.tab}>
          {icon ? <Icon name={icon} /> : <MyFace />}
          <Words maxFontSizeMultiplier={1} style={styles.name}>
            {name}
          </Words>
        </Pressable>
      ))}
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
