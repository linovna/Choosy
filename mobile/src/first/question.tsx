import { t } from "@choosy/shared/i18n";
import type { ComponentProps, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassButtons } from "@/design/glass";
import { useInRoom } from "@/design/room";
import { colors } from "@/design/theme";
import { Slide, SLIDE_FOOT } from "@/first/intro";
import { OVER_HEAD, OVER_SIDE } from "@/pages/over";

/** One question alone on its page, whose answers are the buttons under it: what is only written beside something else is not read. */
export function Question({ onBack, children, ...asked }: ComponentProps<typeof Slide> & { onBack?: () => void; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  return (
    <View style={[styles.all, { paddingTop: top, paddingBottom: Math.max(bottom, 12) }]}>
      <Slide {...asked} />
      <View style={[SLIDE_FOOT, styles.answers]}>{children}</View>
      {onBack && (
        <View pointerEvents="box-none" style={[styles.back, inRoom, { top }]}>
          <GlassButtons buttons={[{ icon: "back", label: t("Back"), onPress: onBack }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  answers: { gap: 12 },
  back: { position: "absolute", height: OVER_HEAD, flexDirection: "row", alignItems: "center", paddingHorizontal: OVER_SIDE },
});
