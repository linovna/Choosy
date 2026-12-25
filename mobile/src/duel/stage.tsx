import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { Haze } from "@/design/haze";
import { colors, SIDE } from "@/design/theme";

/** A moment that takes the whole screen, over the duels: something won, or enough for now. What one can do is under the thumb. `button`: at the top, to show it to others. */
export function Stage({ cover, button, children, actions }: { cover?: string | null; button?: GlassButton; children: ReactNode; actions: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(280)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.all]}>
      {cover && <Haze url={cover} />}
      <KeyboardAvoidingView behavior="padding" style={styles.above}>
        <ScrollView contentContainerStyle={[styles.middle, { paddingTop: top + 24 }]} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        <View style={[styles.actions, { paddingBottom: Math.max(bottom, 16) }]}>{actions}</View>
      </KeyboardAvoidingView>
      {button && (
        <View style={[styles.button, { top: top + 6 }]}>
          <GlassButtons buttons={[button]} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  all: { backgroundColor: colors.page },
  above: { flex: 1 },
  middle: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: SIDE, paddingBottom: 24 },
  button: { position: "absolute", right: 12 },
  actions: { paddingHorizontal: SIDE, gap: 8 },
});
