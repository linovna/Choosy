import { api, type Feedback } from "@choosy/shared/api";
import { formatDaysAgo } from "@choosy/shared/format";
import { adminFeedbackQuery } from "@choosy/shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { AdminPage } from "@/admin/page";
import { ask } from "@/design/ask";
import { LittleButton } from "@/design/button";
import { Chips } from "@/design/chips";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { TILE_CORNER } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";

const KINDS = { All: undefined, Ideas: "idea", Problems: "problem" } as const;
type Shown = keyof typeof KINDS;

/** What people wrote, the latest first, until it is handled. */
export default function Messages() {
  const [shown, show] = useState<Shown>("All");
  return (
    <AdminPage title="Messages">
      <View style={styles.kinds}>
        <Chips among={Object.keys(KINDS) as Shown[]} value={shown} onChange={show} />
      </View>
      <Answer query={adminFeedbackQuery}>
        {(all) => {
          const written = all.filter(({ kind }) => !KINDS[shown] || kind === KINDS[shown]);
          if (written.length === 0)
            return (
              <Words quiet style={styles.none}>
                Nothing to read.
              </Words>
            );
          return written.map((one) => <Written key={one.feedback_id} {...one} />);
        }}
      </Answer>
    </AdminPage>
  );
}

function Written({ feedback_id, kind, words, app, author, created_at }: Feedback) {
  const router = useRouter();
  const client = useQueryClient();
  const close = useMutation({
    mutationFn: () => api.closeFeedback(feedback_id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminFeedbackQuery.queryKey });
      say("Closed");
    },
    onError: (error) => say(error.message),
  });
  return (
    <View style={styles.card}>
      <Row
        before={author ? <Face person={author} size={42} /> : undefined}
        title={author?.username ?? "A guest"}
        detail={[kind === "idea" ? "Idea" : "Problem", formatDaysAgo(created_at)].join(" · ")}
        after={author && <Icon name="next" size={18} color={colors.quiet} />}
        onPress={author ? () => router.push({ pathname: "/person/[code]", params: { code: author.code } }) : undefined}
      />
      <View style={styles.inside}>
        <Words selectable>{words}</Words>
        <Words kind="small" quiet>
          {app ? `App ${app}` : "Site"}
        </Words>
        <LittleButton
          title="Close"
          label={`Close the message of ${author?.username ?? "a guest"}`}
          kind="calm"
          isBusy={close.isPending}
          onPress={() => ask({ title: "Close this message?", detail: "It is erased. This cannot be undone.", yes: "Close" }, () => close.mutate())}
          style={styles.close}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kinds: { paddingBottom: 18 },
  none: { paddingHorizontal: SIDE },
  card: { marginHorizontal: 16, marginBottom: 14, paddingVertical: 8, borderRadius: TILE_CORNER, overflow: "hidden", backgroundColor: colors.card },
  inside: { gap: 14, paddingTop: 4, paddingBottom: 12, paddingHorizontal: SIDE },
  close: { alignSelf: "flex-start" },
});
