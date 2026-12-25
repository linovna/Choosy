import { api } from "@choosy/shared/api";
import { deezerProfileQuery, meQuery } from "@choosy/shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { inviteIn } from "@/invite/link";
import { useAdd } from "@/music/bring";
import { goHome } from "@/pages/go-home";

/** Of Deezer, short ones included, with or without words around: its share menu adds some. */
const LINK = /(https?:\/\/)?([\w-]+\.)*(deezer\.com|deezer\.page\.link|dzr\.page\.link)\/\S+/i;
export const isLink = (text: string) => LINK.test(text) || inviteIn(text) !== undefined;

/**
 * Opens what a link leads to: the invitation of a friend, or on Deezer an album or a playlist to rank, or a profile to choose from.
 * `isFirst`: from a screen that is only a way there, which leaves.
 */
export function useOpenLink({ isFirst = false } = {}) {
  const router = useRouter();
  const client = useQueryClient();
  const leave = () => isFirst && goHome(router);
  const add = useAdd(({ playlist_id }) => { leave(); router.push({ pathname: "/ranking/[id]", params: { id: playlist_id } }); });
  return useMutation({
    mutationFn: async (text: string) => {
      const invite = inviteIn(text);
      if (invite) {
        leave();
        return router.push({ pathname: "/i/[token]", params: { token: invite } });
      }
      const { kind, deezer_id } = await api.openDeezerLink(LINK.exec(text)?.[0] ?? text.trim());
      if (kind !== "profile") return void (await add.mutateAsync({ kind, id: deezer_id, title: "" }));
      client.setQueryData(deezerProfileQuery.queryKey, await api.chooseDeezerProfile(deezer_id));
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, deezer_profile_id: deezer_id });
      leave();
      router.navigate("/deezer");
    },
  });
}

/** In the search: a link pasted there needs no button. */
export function FromLink({ link }: { link: string }) {
  const { mutate, isPending, error } = useOpenLink();
  useEffect(() => mutate(link), [mutate, link]);
  return (
    <View style={styles.all}>
      {isPending && <ActivityIndicator color={colors.text} />}
      <Words style={styles.center}>{error ? error.message : isPending ? "Opening the link" : "It is open"}</Words>
      {!isPending && <Button title={error ? "Try again" : "Open it again"} kind="calm" onPress={() => mutate(link)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 18, paddingTop: 50, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
});
