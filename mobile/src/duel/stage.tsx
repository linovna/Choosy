import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Haze } from "@/design/haze";
import { colors, SIDE } from "@/design/theme";

/** A moment that takes the whole screen, over the duels: something won, or enough for now. What one can do is under the thumb. */
export function Stage({ cover, children, actions }: { cover?: string | null; children: ReactNode; actions: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(280)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.all]}>
      {cover && <Haze url={cover} />}
      <ScrollView contentContainerStyle={[styles.middle, { paddingTop: top + 24 }]} alwaysBounceVertical={false}>
        {children}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: Math.max(bottom, 16) }]}>{actions}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  all: { backgroundColor: colors.page },
  middle: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: SIDE, paddingBottom: 24 },
  actions: { paddingHorizontal: SIDE, gap: 8 },
});
