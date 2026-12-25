import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassButtons, type GlassButton } from "@/design/glass";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

interface OverProps {
  title?: string;
  buttons?: GlassButton[];
  /** False when the content scrolls by itself, or does not. */
  scrolls?: boolean;
  children: ReactNode;
}

const HEAD = 56;

/** A screen over the five pages: its way back at the top left, and a swipe from anywhere does the same. */
export function Over({ title, buttons = [], scrolls = true, children }: OverProps) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={styles.all}>
      {scrolls ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: top + HEAD, paddingBottom: bottom + 24 }}>
          {title && (
            <Words kind="title" style={styles.title}>
              {title}
            </Words>
          )}
          {children}
        </ScrollView>
      ) : (
        children
      )}
      <View pointerEvents="box-none" style={[styles.head, { top }]}>
        <GlassButtons buttons={[{ icon: "back", label: "Back", onPress: router.back }]} />
        {buttons.length > 0 && <GlassButtons buttons={buttons} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  head: { position: "absolute", left: 12, right: 12, height: HEAD, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 12 },
});
