import { t } from "@choosy/shared/i18n";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Round } from "@/design/round";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** The top of a sheet that goes on in steps: the way back to the one before, its name, and what is at its end. */
export function StepHead({ title, onBack, children }: { title: string; onBack?: () => void; children?: ReactNode }) {
  return (
    <View style={styles.head}>
      {onBack && <Round icon="back" label={t("Back")} onPress={onBack} />}
      <Words kind="heading" numberOfLines={2} style={styles.title}>
        {title}
      </Words>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: SIDE },
  title: { flex: 1 },
});
