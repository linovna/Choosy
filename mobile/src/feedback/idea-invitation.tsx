import { useIdeaInvitation } from "@choosy/shared/feedback";
import { t } from "@choosy/shared/i18n";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Cross } from "@/design/round";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { ideaMemory } from "@/feedback/idea-memory";

/** One quiet line at the end of something finished, now and then. */
export function IdeaInvitation() {
  const router = useRouter();
  if (!useIdeaInvitation(ideaMemory)) return null;
  return (
    <View style={styles.line}>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/settings/feedback", params: { kind: "idea" } })} style={({ pressed }) => [styles.ask, pressed && styles.pressed]}>
        <Words kind="small" style={styles.words}>
          {t("An idea to make Choosy better?")}
        </Words>
      </Pressable>
      <Cross label={t("No idea for now")} onPress={ideaMemory.settled} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingTop: 14 },
  ask: { flexShrink: 1, minHeight: 44, justifyContent: "center" },
  words: { color: colors.lilac },
  pressed: { opacity: 0.6 },
});
