import MaskedView from "@react-native-masked-view/masked-view";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Fade } from "@/design/fade";

/** Its types are of an older React Native, which this one does not take for a component. */
const Masked = MaskedView as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;
/** How wide the end that fades is. */
const END = 48;

/**
 * A row that scrolls sideways up to something that stays in place: it melts away before it, as long as something is left there. Its
 * own pixels fade, not a ground laid over them, so that the colours of the page behind go on.
 */
export function FadingRow({ children, style, contentStyle }: { children: ReactNode; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle> }) {
  const x = useSharedValue(0);
  const room = useSharedValue(0);
  const width = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => x.set(contentOffset.x));
  // Whole again little by little, over the last points of the row.
  const whole = useAnimatedStyle(() => ({ opacity: room.value === 0 ? 1 : 1 - Math.min(1, Math.max(0, (width.value - room.value - x.value) / (END / 2))) }));
  return (
    <Masked
      style={style}
      maskElement={
        <View style={styles.mask}>
          <View style={styles.solid} />
          <View style={styles.end}>
            <Fade from={0} to={1} isAcross />
            <Animated.View style={[StyleSheet.absoluteFill, styles.black, whole]} />
          </View>
        </View>
      }
    >
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onLayout={({ nativeEvent }) => room.set(nativeEvent.layout.width)}
        onContentSizeChange={(to) => width.set(to)}
        contentContainerStyle={contentStyle}
      >
        {children}
      </Animated.ScrollView>
    </Masked>
  );
}

const styles = StyleSheet.create({
  mask: { flex: 1, flexDirection: "row" },
  solid: { flex: 1, backgroundColor: "#000000" },
  end: { width: END },
  black: { backgroundColor: "#000000" },
});
