import { t } from "@choosy/shared/i18n";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** Above a wall of albums: the way to one's own, which a button at its end would hide. */
export function DeezerDoor({ onPress, isBusy = false }: { onPress: () => void; isBusy?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: isBusy }} disabled={isBusy} onPress={onPress} style={({ pressed }) => [styles.door, pressed && styles.pressed]}>
      <View style={styles.logo}>
        <Icon name="deezer" size={24} />
      </View>
      <View style={styles.words}>
        <Words kind="strong">{t("Is your music on Deezer?")}</Words>
        <Words kind="small" quiet>
          {t("Bring your albums and your playlists")}
        </Words>
      </View>
      {isBusy ? <ActivityIndicator color={colors.text} /> : <Icon name="next" size={20} color={colors.quiet} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  door: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, marginHorizontal: SIDE, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: colors.purple, backgroundColor: "rgba(162, 56, 255, 0.16)" },
  pressed: { opacity: 0.7 },
  logo: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple },
  words: { flex: 1, minWidth: 0 },
});
