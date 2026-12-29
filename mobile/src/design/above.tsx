import type { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { useKeyboard } from "@/device/keyboard";

/** What is left empty above the bar of the pages, and above the keyboard. */
const ABOVE_BAR = 78;
const ABOVE_KEYBOARD = 14;

/**
 * At the bottom of the screen, over whatever is open and always above the keyboard: on an iPhone, a sheet or a card is drawn over the whole
 * app, and would hide what is not in the window itself. To mount only while it says something: a card opened later would come over it.
 */
export function Above({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const keyboard = useKeyboard();
  const place = useAnimatedStyle(() => ({ bottom: Math.max(bottom + ABOVE_BAR, keyboard.value + ABOVE_KEYBOARD) }));
  const all = (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="box-none" style={[styles.place, place]}>
        {children}
      </Animated.View>
    </View>
  );
  return Platform.OS === "ios" ? <FullWindowOverlay>{all}</FullWindowOverlay> : all;
}

const styles = StyleSheet.create({ place: { position: "absolute", left: 0, right: 0, alignItems: "center" } });
