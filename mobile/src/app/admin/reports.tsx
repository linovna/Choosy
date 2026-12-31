import { api, type Person, type ReportedPerson } from "@choosy/shared/api";
import { formatDaysAgo, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { adminReportsQuery } from "@choosy/shared/queries";
import { REPORT_REASONS } from "@choosy/shared/report";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { AdminPage } from "@/admin/page";
import { ask } from "@/design/ask";
import { LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { Part, TILE_CORNER } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** People to decide on, the most reported first, then those who are suspended. */
export default function Reports() {
  return (
    <AdminPage title="Reported people">
      <Answer query={adminReportsQuery}>
        {(people) => {
          const [waiting, suspended] = [people.filter((p) => p.is_active), people.filter((p) => !p.is_active)];
          return (
            <>
              {waiting.length === 0 && (
                <Words quiet style={styles.none}>
                  No report to read.
                </Words>
              )}
              {waiting.map((reported) => (
                <Reported key={reported.person.user_id} {...reported} />
              ))}
              {suspended.length > 0 && (
                <Part title="Suspended">
                  {suspended.map((reported) => (
                    <Reported key={reported.person.user_id} {...reported} />
                  ))}
                </Part>
              )}
            </>
          );
        }}
      </Answer>
    </AdminPage>
  );
}

function useModeration(change: (code: string) => Promise<null>, done: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ code }: Person) => change(code),
    onSuccess: async (_, { username }) => {
      await client.invalidateQueries({ queryKey: ["admin"] });
      say(`${username}: ${done}`);
    },
    onError: (error) => say(error.message),
  });
}

function Reported({ person, is_active: isActive, reports }: ReportedPerson) {
  const router = useRouter();
  const dismiss = useModeration(api.dismissReports, "reports closed");
  const suspend = useModeration(api.suspend, "suspended");
  const restore = useModeration(api.restore, "back");
  const { username, code } = person;
  const isBusy = dismiss.isPending || suspend.isPending || restore.isPending;
  return (
    <View style={styles.card}>
      <Row
        before={<Face person={person} size={46} />}
        title={username}
        detail={reports.length > 0 ? plural(reports.length, "report") : "No report left"}
        // Suspended, their page no longer exists for anyone.
        after={isActive && <Icon name="next" size={18} color={colors.quiet} />}
        onPress={isActive ? () => router.push({ pathname: "/person/[code]", params: { code } }) : undefined}
      />
      <View style={styles.inside}>
        {reports.map(({ reporter, reason, details, created_at }) => (
          <View key={reporter.user_id} accessible style={styles.report}>
            <Words kind="strong">{t(REPORT_REASONS[reason])}</Words>
            {details && <Words>{details}</Words>}
            <Words kind="small" quiet>
              {reporter.username}, {formatDaysAgo(created_at)}
            </Words>
          </View>
        ))}
        <View style={styles.answers}>
          {reports.length > 0 && (
            <LittleButton
              title="Close the reports"
              label={`Close the reports on ${username}`}
              kind="calm"
              isBusy={isBusy}
              onPress={() => ask({ title: `Close the reports on ${username}?`, detail: "What was said of them is erased. This cannot be undone.", yes: "Close the reports" }, () => dismiss.mutate(person))}
            />
          )}
          {isActive ? (
            <LittleButton
              title="Suspend"
              label={`Suspend ${username}`}
              kind="calm"
              isBusy={isBusy}
              onPress={() => ask({ title: `Suspend ${username}?`, detail: "They can no longer sign in, and nobody finds them any more. Nothing is deleted: you can restore them here.", yes: "Suspend" }, () => suspend.mutate(person))}
            />
          ) : (
            <LittleButton title="Restore" label={`Restore ${username}`} isBusy={isBusy} onPress={() => restore.mutate(person)} />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  none: { paddingHorizontal: SIDE },
  card: { marginHorizontal: 16, marginBottom: 14, paddingVertical: 8, borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  inside: { gap: 14, paddingTop: 4, paddingBottom: 12, paddingHorizontal: SIDE },
  report: { gap: 2, paddingLeft: 12, borderLeftWidth: 2, borderColor: colors.line },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
});
