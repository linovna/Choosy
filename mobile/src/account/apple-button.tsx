import { t } from "@choosy/shared/i18n";
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from "expo-apple-authentication";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { colors } from "@/design/theme";

/** Apple writes in proportion to the height it is given: at this one, its words are as large as those of the other buttons. */
const DRAWN = 47;

/** The words and the sign are drawn by Apple, as it asks, in a button of our size. */
export function AppleButton({ isBusy, onPress }: { isBusy: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("Continue with Apple")} accessibilityState={{ busy: isBusy }} disabled={isBusy} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      {isBusy ? (
        <ActivityIndicator color={colors.page} />
      ) : (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppleAuthenticationButton buttonType={AppleAuthenticationButtonType.CONTINUE} buttonStyle={AppleAuthenticationButtonStyle.WHITE} cornerRadius={0} style={styles.drawn} onPress={onPress} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: 56, borderRadius: 28, overflow: "hidden", justifyContent: "center", backgroundColor: "#fff" },
  pressed: { opacity: 0.8 },
  drawn: { height: DRAWN },
});
