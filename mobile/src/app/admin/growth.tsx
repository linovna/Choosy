import type { AdminCohort } from "@choosy/shared/api";
import { compact, formatShortDay, percent } from "@choosy/shared/format";
import { adminGrowthQuery } from "@choosy/shared/queries";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { FigureLine } from "@/admin/figures";
import { AdminPage, Period, usePeriod } from "@/admin/page";
import { shareOf } from "@/admin/shares";
import { Group } from "@/design/group";
import { Part } from "@/design/part";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** From trying to staying: each step under the one before. */
export default function Growth() {
  const days = usePeriod();
  const share = (part: number, whole: number, of: string) => {
    const said = shareOf(part, whole);
    return said && `${said} ${of}`;
  };
  return (
    <AdminPage title="Growth">
      <Period />
      <Answer query={adminGrowthQuery(days)}>
        {(data) => (
          <>
            <Group title="Guests">
              <FigureLine name="guests" figure={data.guests} />
              <FigureLine name="guests_playing" figure={data.guests_playing} detail={share(data.guests_playing, data.guests, "of them")} />
              <FigureLine name="guests_joining" figure={data.guests_joining} detail={share(data.guests_joining, data.guests, "of the guests")} />
            </Group>
            <Group title="Links to compare">
              <FigureLine name="links_sent" figure={data.links_sent} />
              <FigureLine name="links_opened" figure={data.links_opened} />
              <FigureLine name="links_answered" figure={data.links_answered} detail={share(data.links_answered, data.links_opened, "of those who started")} />
              <FigureLine name="links_joining" figure={data.links_joining} detail="Among those from guests" />
            </Group>
            <Group>
              <FigureLine name="direct_accounts" figure={data.direct_accounts} />
              <FigureLine name="friendships" figure={data.friendships} />
            </Group>
            <Cohorts cohorts={data.cohorts} />
          </>
        )}
      </Answer>
    </AdminPage>
  );
}

/** One line for each week, one square for each week after it. */
function Cohorts({ cohorts }: { cohorts: AdminCohort[] }) {
  const weeks = Math.max(0, ...cohorts.map(({ active }) => active.length));
  return (
    <Part title="Who comes back">
      <View style={styles.cohorts}>
        <Words quiet>{weeks === 0 ? "It takes two weeks after the first accounts." : "Of the accounts of each week, how many came again one week later, two weeks later…"}</Words>
        {weeks > 0 &&
          cohorts.map(({ week, people, active }) => (
            <View key={week} accessible accessibilityLabel={`Week of ${formatShortDay(week)}, ${people} accounts: ${active.map((n) => percent(n / people)).join(", ") || "too early"}`} style={styles.cohort}>
              <View style={styles.week}>
                <Words kind="small" numberOfLines={1} maxFontSizeMultiplier={1.1}>
                  {formatShortDay(week)}
                </Words>
                <Words kind="small" quiet maxFontSizeMultiplier={1.1} style={styles.small}>
                  {compact(people)}
                </Words>
              </View>
              {Array.from({ length: weeks }, (_, i) => {
                const came = active[i];
                return (
                  <View key={i} style={[styles.square, came === undefined && styles.none]}>
                    {came !== undefined && (
                      <>
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.purple, opacity: 0.9 * Math.min(1, came / people) }]} />
                        <Words kind="small" maxFontSizeMultiplier={1} style={styles.small}>
                          {percent(came / people)}
                        </Words>
                      </>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
      </View>
    </Part>
  );
}

const styles = StyleSheet.create({
  cohorts: { gap: 4, paddingHorizontal: SIDE },
  cohort: { flexDirection: "row", alignItems: "center", gap: 3, minHeight: 44 },
  week: { width: 62 },
  square: { flex: 1, height: 40, borderRadius: 7, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  none: { backgroundColor: "transparent" },
  small: { fontSize: 12, lineHeight: 16 },
});
