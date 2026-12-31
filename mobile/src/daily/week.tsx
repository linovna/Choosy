import type { Daily } from "@choosy/shared/api";
import { tn } from "@choosy/shared/format";
import { language } from "@choosy/shared/i18n";
import { StyleSheet, View } from "react-native";
import { Icon } from "@/design/icon";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";

/** The first letter of the day. At noon: whatever the clock, it is that day. */
const letterOf = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(language(), { weekday: "narrow" });

/** The last seven days. One that was forgiven has a mark of its own: it is not a hole. */
export function Week({ week }: Pick<Daily, "week">) {
  const reached = week.filter((day) => day.is_reached).length;
  return (
    <View accessible accessibilityLabel={tn(reached, "{n} day done of the last seven", "{n} days done of the last seven")} style={styles.week}>
      {week.map(({ day, is_reached, is_forgiven }, i) => (
        <View key={day} style={styles.day}>
          <View style={[styles.mark, is_reached && styles.reached, i === week.length - 1 && !is_reached && styles.today]}>
            {is_reached ? <Icon name="check" size={18} /> : is_forgiven && <View style={styles.rest} />}
          </View>
          <Words kind="small" quiet maxFontSizeMultiplier={1.2}>
            {letterOf(day)}
          </Words>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: "row", justifyContent: "space-between", maxWidth: 340, width: "100%", alignSelf: "center" },
  day: { alignItems: "center", gap: 6 },
  mark: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  reached: { backgroundColor: colors.purple },
  today: { borderWidth: 2, borderColor: colors.purple },
  rest: { width: 12, height: 3, borderRadius: 2, backgroundColor: colors.quiet },
});
