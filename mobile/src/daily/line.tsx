import type { Daily } from "@choosy/shared/api";
import { sayStreak, sayToday } from "@choosy/shared/daily";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { DailyRing } from "@/daily/ring";
import { Icon } from "@/design/icon";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";

/** The goal of the day on Home: one line, the same reached or not, so that nothing moves. `isUnderNews`: another line is right above. */
export function DailyLine({ daily, isUnderNews }: { daily: Daily; isUnderNews: boolean }) {
  const router = useRouter();
  return (
    <View style={[styles.line, isUnderNews && styles.under]}>
      <Row before={<DailyRing daily={daily} size={46} />} title={sayToday(daily)} detail={sayStreak(daily)} after={<Icon name="next" size={20} color={colors.quiet} />} onPress={() => router.push("/daily")} />
    </View>
  );
}

const styles = StyleSheet.create({
  // As a piece of news, whose place it shares.
  line: { marginTop: 30, marginBottom: -18 },
  under: { marginTop: 18 },
});
