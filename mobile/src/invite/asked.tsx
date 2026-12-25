import { api, type AskReceived, type User } from "@choosy/shared/api";
import { asksQuery, playlistsQuery, useAsksMutation } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { say } from "@/design/message";
import { Pair } from "@/design/pair";
import { Part, Tile } from "@/design/part";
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
    title: is_ready ? "Compare" : isBegun ? "Keep ranking" : "Rank it",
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
      <LittleButton title="Not now" label={`Not now, ${ask.title}`} kind="calm" isBusy={to.isLeaving} onPress={to.putAway} style={styles.answer} />
      <LittleButton title={to.title} label={`${to.title}, ${ask.title}`} isBusy={to.isBusy} onPress={to.answer} style={styles.answer} />
    </>
  );
}

/** On Home: one at a time, the latest first. */
export function AskedCard({ asks: [latest], me }: { asks: AskReceived[]; me: User }) {
  const to = useAnswer(latest);
  if (!latest || !to) return null;
  const { sender, title, picture_med } = latest;
  return (
    <Part title={`${sender.username} asks you`}>
      <Tile url={picture_med} style={styles.tile}>
        <View style={styles.about}>
          <View style={styles.of}>
            <Cover url={picture_med} size={112} corner={6} />
            <View style={styles.pair}>
              <Pair people={[sender, me]} size={46} />
            </View>
          </View>
          <Words kind="strong" numberOfLines={4} style={styles.question}>
            {to.title === "Rank it" ? `How would you rank ${title}?` : `Do you hear the same thing on ${title}?`}
          </Words>
        </View>
        <View style={styles.answers}>
          <Answers ask={latest} to={to} />
        </View>
      </Tile>
    </Part>
  );
}

/** Among what waits for an answer, above my friends. */
export function AskedRow({ ask }: { ask: AskReceived }) {
  const router = useRouter();
  const to = useAnswer(ask)!;
  const { sender, title, picture_med } = ask;
  return (
    <View style={styles.block}>
      <Row
        before={<Face person={sender} size={54} />}
        title={sender.username}
        detail={`Asks you to rank ${title}`}
        after={<Cover url={picture_med} size={48} />}
        onPress={() => router.push({ pathname: "/person/[code]", params: { code: sender.code } })}
      />
      <View style={[styles.answers, styles.inBlock]}>
        <Answers ask={ask} to={to} />
      </View>
    </View>
  );
}

/** On the page of the album: why it is worth ranking now. Its main button answers. */
export function AskedLine({ ask: { sender } }: { ask: AskReceived }) {
  return (
    <View style={styles.line} accessible>
      <Face person={sender} size={36} />
      <Words style={styles.grows}>{sender.username} asks you to rank it, then you see how much you agree.</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { gap: 18, padding: 20 },
  about: { flexDirection: "row", alignItems: "center", gap: 20 },
  of: { width: 112, paddingBottom: 18 },
  pair: { position: "absolute", bottom: 0, alignSelf: "center" },
  question: { flex: 1, fontSize: 20, lineHeight: 25 },
  answers: { flexDirection: "row", gap: 10 },
  answer: { flex: 1, minHeight: 44, borderRadius: 22 },
  block: { marginTop: 4, marginBottom: 18, marginHorizontal: 16, paddingTop: 6, paddingBottom: 16, borderRadius: 26, backgroundColor: colors.card, overflow: "hidden" },
  inBlock: { paddingHorizontal: 18, paddingTop: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE, paddingBottom: 22 },
  grows: { flex: 1, minWidth: 0 },
});
