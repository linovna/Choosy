import { api, type AskReceived } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { asksQuery, playlistsQuery, useAsksMutation } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { say } from "@/design/message";
import { Round } from "@/design/round";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { pendingInvite } from "@/invite/pending";

const failed = { onError: ({ message }: Error) => say(message) };

/** What a friend asked me to rank: one touch starts the duels, or leads to how much we agree once they are played. */
export function useAnswer(ask: AskReceived | undefined) {
  const router = useRouter();
  const client = useQueryClient();
  const { data: playlists } = useQuery(playlistsQuery);
  const away = useAsksMutation(api.putAskAway);
  const start = useMutation({
    mutationFn: (token: string) => api.startInvite(token),
    onSuccess: ({ playlist_id }, token) => {
      void client.invalidateQueries({ queryKey: playlistsQuery.queryKey });
      void client.invalidateQueries({ queryKey: asksQuery.queryKey });
      // The first pause of these duels leads to the result.
      pendingInvite.remember(playlist_id, token);
      router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
    },
    ...failed,
  });
  if (!ask) return undefined;
  const { token, is_ready, playlist_id } = ask;
  const isBegun = playlists?.some((p) => p.playlist_id === playlist_id && p.nb_comparisons > 0) ?? false;
  return {
    title: is_ready ? t("Compare") : isBegun ? t("Keep ranking") : t("Rank it"),
    isBusy: start.isPending,
    answer: () => (is_ready ? router.push({ pathname: "/i/[token]", params: { token } }) : start.mutate(token)),
    putAway: () => away.mutate(token, failed),
    isLeaving: away.isPending,
  };
}

type Answer = NonNullable<ReturnType<typeof useAnswer>>;

/** Both answers, always in sight. The friend is not told of the first one. */
function Answers({ ask, to }: { ask: AskReceived; to: Answer }) {
  return (
    <>
      <LittleButton title={t("Not now")} label={t("Not now, {title}", { title: ask.title })} kind="calm" isBusy={to.isLeaving} onPress={to.putAway} style={styles.answer} />
      <LittleButton title={to.title} label={`${to.title}, ${ask.title}`} isBusy={to.isBusy} onPress={to.answer} style={styles.answer} />
    </>
  );
}

/** Among what waits for an answer, above my friends. */
export function AskedCard({ ask }: { ask: AskReceived }) {
  const router = useRouter();
  const to = useAnswer(ask)!;
  const { sender, title, picture_med } = ask;
  return (
    <View style={styles.block}>
      <Row
        before={<Face person={sender} size={54} />}
        title={sender.username}
        detail={t("Asks you to rank {title}", { title })}
        after={<Cover url={picture_med} size={48} />}
        onPress={() => router.push({ pathname: "/person/[code]", params: { code: sender.code } })}
      />
      <View style={[styles.answers, styles.inBlock]}>
        <Answers ask={ask} to={to} />
      </View>
    </View>
  );
}

/** The same on one line, among all that friends ask me. */
export function AskedRow({ ask }: { ask: AskReceived }) {
  const router = useRouter();
  const to = useAnswer(ask)!;
  const { sender, title, picture_med } = ask;
  return (
    <View style={styles.beside}>
      <View style={styles.grows}>
        <Row before={<Cover url={picture_med} size={54} />} title={title} detail={t("{name} asks you", { name: sender.username })} onPress={() => router.push({ pathname: "/person/[code]", params: { code: sender.code } })} />
      </View>
      <Round icon="cross" label={t("Not now, {title}", { title })} isBusy={to.isLeaving} onPress={to.putAway} />
      <LittleButton title={to.title} label={`${to.title}, ${title}`} isBusy={to.isBusy} onPress={to.answer} style={styles.inRow} />
    </View>
  );
}

/** On the page of the music: why it is worth ranking now. Its main button answers. */
export function AskedLine({ ask: { sender } }: { ask: AskReceived }) {
  return (
    <View style={styles.line} accessible>
      <Face person={sender} size={36} />
      <Words style={styles.grows}>{t("{name} asks you to rank it, then you see how much you agree.", { name: sender.username })}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  answers: { flexDirection: "row", gap: 10 },
  answer: { flex: 1, minHeight: 44, borderRadius: 22 },
  block: { marginTop: 4, marginBottom: 18, marginHorizontal: 16, paddingTop: 6, paddingBottom: 16, borderRadius: 26, backgroundColor: colors.card, overflow: "hidden" },
  inBlock: { paddingHorizontal: 18, paddingTop: 4 },
  beside: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 16 },
  inRow: { minHeight: 44, borderRadius: 22 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE, paddingBottom: 22 },
  grows: { flex: 1, minWidth: 0 },
});
