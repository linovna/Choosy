import { useRef, type ReactNode, type RefObject } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { colors, SIDE, soft } from "@/design/theme";
import { Words } from "@/design/words";
import { useKeyboard } from "@/device/keyboard";
import type { EyesHandle } from "@/mascot/eyes";
import { Perched } from "@/mascot/perched";
import { Over } from "@/pages/over";

interface DoorstepProps {
  eyes: RefObject<EyesHandle | null>;
  /** Names what is shown: another one comes in from the side. */
  step: string;
  title: string;
  detail: string;
  /** The step comes from the left, as something seen before. */
  isBack: boolean;
  onBack: () => void;
  /** Nothing before it: a cross, rather than an arrow. */
  isFirst: boolean;
  children: ReactNode;
}

/** Under the last button, beside the keyboard as at the end of the screen. */
const FOOT = 20;

/**
 * Where one signs in and creates an account, a step at a time: a panel at the bottom, under the thumb, that the keyboard lifts, and the
 * eyes on its edge, as large as the room allows.
 */
export function Doorstep({ eyes, step, title, detail, isBack, onBack, isFirst, children }: DoorstepProps) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const inRoom = useInRoom();
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => scrolled.set(contentOffset.y));
  const keyboard = useKeyboard();
  const end = Math.max(bottom, FOOT);
  const foot = useDerivedValue(() => Math.max(keyboard.value + FOOT, end));
  // The panel follows the height of what it holds, from one step to the next.
  const inside = useSharedValue(0);
  const isMeasured = useRef(false);
  const measure = (to: number) => {
    inside.set(isMeasured.current ? withTiming(to, { duration: 280, easing: soft }) : to);
    isMeasured.current = true;
  };
  const room = useDerivedValue(() => height - top - inside.value - foot.value);
  const panel = useAnimatedStyle(() => (inside.value === 0 ? { paddingBottom: foot.value } : { height: inside.value + foot.value }));
  return (
    <Over onBack={onBack} isCard={isFirst} scrolled={scrolled}>
      <Animated.ScrollView onScroll={onScroll} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ minHeight: height, paddingTop: top }}>
        <Perched eyes={eyes} room={room} />
        <Animated.View style={[styles.panel, panel]}>
          <View onLayout={({ nativeEvent }) => measure(nativeEvent.layout.height)}>
            <Animated.View key={step} entering={(isBack ? FadeInLeft : FadeInRight).duration(280).easing(soft)} style={[styles.step, inRoom]}>
              <View style={styles.title}>
                <Words kind="title" style={styles.center}>
                  {title}
                </Words>
                <Words quiet style={styles.center}>
                  {detail}
                </Words>
              </View>
              {children}
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.ScrollView>
    </Over>
  );
}

const styles = StyleSheet.create({
  panel: { overflow: "hidden", borderTopLeftRadius: 36, borderTopRightRadius: 36, borderCurve: "continuous", backgroundColor: colors.card },
  step: { gap: 12, paddingHorizontal: SIDE + 4, paddingTop: 30 },
  title: { gap: 8, paddingHorizontal: 12, paddingBottom: 14 },
  center: { textAlign: "center" },
});
