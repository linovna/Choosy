import { t } from "@choosy/shared/i18n";
import { useEffect, type ReactNode } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { Fade } from "@/design/fade";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useGoBack } from "@/pages/go-home";

interface OverProps {
  title?: string;
  buttons?: GlassButton[];
  /** For content that scrolls by itself: how far it is, from its top. It starts under `OVER_HEAD`. */
  scrolled?: SharedValue<number>;
  /** How far down the title has left the screen: it then shows between the buttons. */
  titleLeaves?: number;
  /** Goes back inside this screen, for now, rather than out of it. */
  onBack?: () => void;
  /** It came from the bottom, over anything: a cross closes it. */
  isCard?: boolean;
  /** A form, with its button last: once the keyboard is there, the button is above it. */
  endsAboveKeyboard?: boolean;
  children: ReactNode;
}

/** The height of the buttons, under the clock. */
export const OVER_HEAD = 56;
/** Between the buttons and the edge. */
export const OVER_SIDE = 12;

/** A screen over the five pages: its way back at the top left, and a swipe from anywhere does the same. */
export function Over({ title, buttons = [], scrolled, titleLeaves = 44, onBack, isCard = false, endsAboveKeyboard = false, children }: OverProps) {
  const goBack = useGoBack();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const own = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => own.set(contentOffset.y));
  const y = scrolled ?? own;
  const scroll = useAnimatedRef<Animated.ScrollView>();
  useEffect(() => {
    if (!endsAboveKeyboard) return;
    const shown = Keyboard.addListener("keyboardDidShow", () => scroll.current?.scrollToEnd());
    return () => shown.remove();
  }, [endsAboveKeyboard, scroll]);
  const ground = useAnimatedStyle(() => ({ opacity: withTiming(y.value > 20 ? 1 : 0, { duration: 250 }) }));
  const name = useAnimatedStyle(() => ({ opacity: withTiming(y.value > titleLeaves ? 1 : 0, { duration: 200 }) }));
  return (
    <View style={styles.all}>
      {scrolled ? (
        children
      ) : (
        <Animated.ScrollView ref={scroll} onScroll={onScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[inRoom, { paddingTop: top + OVER_HEAD, paddingBottom: bottom + 24 }]}>
          {title && (
            <Words kind="title" style={styles.title}>
              {title}
            </Words>
          )}
          {children}
        </Animated.ScrollView>
      )}
      <Animated.View pointerEvents="none" style={[styles.ground, { height: top + OVER_HEAD + 14 }, ground]}>
        <Fade from={0.82} to={1} />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.head, inRoom, { top }]}>
        <GlassButtons buttons={[{ icon: isCard ? "cross" : "back", label: isCard ? t("Close") : t("Back"), onPress: onBack ?? goBack }]} />
        <Animated.View style={[styles.name, name]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Words kind="strong" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {title}
          </Words>
        </Animated.View>
        {buttons.length > 0 ? <GlassButtons buttons={buttons} /> : <View style={styles.nothing} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  ground: { position: "absolute", top: 0, left: 0, right: 0 },
  head: { position: "absolute", paddingHorizontal: OVER_SIDE, height: OVER_HEAD, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  name: { flex: 1, alignItems: "center" },
  nothing: { width: 44 },
  title: { paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 12 },
});
