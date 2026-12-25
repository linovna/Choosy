import { api } from "@choosy/shared/api";
import { deezerProfileQuery, meQuery } from "@choosy/shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useAdd } from "@/music/bring";

/** Of Deezer, short ones included, with or without words around: its share menu adds some. */
const LINK = /(https?:\/\/)?([\w-]+\.)*(deezer\.com|deezer\.page\.link|dzr\.page\.link)\/\S+/i;
export const isLink = (text: string) => LINK.test(text);

/** Opens what a link of Deezer leads to: an album or a playlist to rank, or a profile to choose from. */
export function useOpenLink() {
  const router = useRouter();
  const client = useQueryClient();
  const add = useAdd(({ playlist_id }) => router.push({ pathname: "/ranking/[id]", params: { id: playlist_id } }));
  return useMutation({
    mutationFn: async (text: string) => {
      const { kind, deezer_id } = await api.openDeezerLink(LINK.exec(text)?.[0] ?? text.trim());
      if (kind !== "profile") return void (await add.mutateAsync({ kind, id: deezer_id, title: "" }));
      client.setQueryData(deezerProfileQuery.queryKey, await api.chooseDeezerProfile(deezer_id));
      client.setQueryData(meQuery.queryKey, (me) => me && { ...me, deezer_profile_id: deezer_id });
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
      <Words style={styles.center}>{error ? error.message : isPending ? "Opening the link of Deezer" : "It is in your music"}</Words>
      {!isPending && <Button title={error ? "Try again" : "Open it again"} kind="calm" onPress={() => mutate(link)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 18, paddingTop: 50, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
});
