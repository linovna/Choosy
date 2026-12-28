import type { Person } from "@choosy/shared/api";
import { tn } from "@choosy/shared/format";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";

/** Those who answered my link, in one line that opens what they answered. */
export function AnswersLine({ token, answers }: { token: string; answers: Person[] }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        goBack(router);
        router.push({ pathname: "/answers/[token]", params: { token } });
      }}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <Faces people={answers.slice(0, 3)} size={28} around={colors.sheet} />
      <Words numberOfLines={1} style={styles.words}>
        {tn(answers.length, "{n} person answered", "{n} people answered")}
      </Words>
      <Icon name="next" size={18} color={colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: SIDE },
  words: { flex: 1 },
  pressed: { opacity: 0.6 },
});
