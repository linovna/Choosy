import { t } from "@choosy/shared/i18n";
import { NUMBERS } from "@choosy/shared/sign-up";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { showNumbers } from "@/device/numbers";

/** Whether the ratings show, with what it looks like: an example says it better than a word. */
export function NumbersQuestion({ onAnswer }: { onAnswer: () => void }) {
  const answer = (isYes: boolean) => () => {
    showNumbers(isYes);
    onAnswer();
  };
  return (
    <>
      <View style={styles.example} accessible accessibilityLabel={t("For example: {list}", { list: NUMBERS.example.map(([title, rating]) => `${title}, ${rating}`).join(". ") })}>
        {NUMBERS.example.map(([title, rating], i) => (
          <View key={title} style={styles.line}>
            <Words style={styles.place}>{i + 1}</Words>
            <Words style={styles.song}>{title}</Words>
            <Words kind="strong" style={styles.rating}>
              {rating}
            </Words>
          </View>
        ))}
      </View>
      <Button title={t(NUMBERS.yes)} onPress={answer(true)} />
      <Button title={t(NUMBERS.no)} kind="calm" onPress={answer(false)} />
      <Words kind="small" quiet style={styles.later}>
        {t(NUMBERS.later)}
      </Words>
    </>
  );
}

const styles = StyleSheet.create({
  example: { gap: 10, paddingVertical: 16, paddingHorizontal: 20, marginBottom: 12, borderRadius: 20, borderCurve: "continuous", backgroundColor: colors.raised },
  line: { flexDirection: "row", alignItems: "center", gap: 14 },
  place: { width: 14, fontWeight: "600" },
  song: { flex: 1 },
  rating: { color: colors.lilac, fontVariant: ["tabular-nums"] },
  later: { textAlign: "center", paddingTop: 4 },
});
