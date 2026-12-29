import type { User } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";

/** The pencil and its ground, as parts of the picture: 16 and 30 on that of Me. */
const SIGN = 16 / 84;
const PENCIL = 30 / 84;
/** From the corner of the picture to the middle of its edge there: that of a circle. */
const TO_EDGE = 0.146;

/** A touch changes it, which the pencil says. */
export function MyPicture({ me, size }: { me: User; size: number }) {
  const router = useRouter();
  const pencil = Math.round(size * PENCIL);
  const inset = size * TO_EDGE - pencil / 2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("Change my picture")} onPress={() => router.push("/settings/picture")} style={({ pressed }) => pressed && styles.pressed}>
      <Face person={me} size={size} />
      <View style={[styles.pencil, { width: pencil, height: pencil, borderRadius: pencil / 2, right: inset, bottom: inset }]}>
        <Icon name="pencil" size={Math.round(size * SIGN)} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pencil: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: colors.raised, boxShadow: `0 0 0 3px ${colors.page}` },
  pressed: { opacity: 0.6 },
});
