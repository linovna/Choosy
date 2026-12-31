import { isStatus } from "@choosy/shared/account";
import { api, ApiError } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { deezerIdIn, deezerLinkIn } from "@choosy/shared/kinds";
import { deezerProfileQuery, meQuery, playlistsQuery } from "@choosy/shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Alert, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { inviteIn } from "@/invite/link";
import { useAdd } from "@/music/bring";
import { goHome } from "@/pages/go-home";

export const isLink = (text: string) => deezerLinkIn(text) !== undefined || inviteIn(text) !== undefined;

/** The link that was just copied elsewhere, or what `isIt` accepts instead. None when it is something else, or when the phone refused to read it. */
export async function copiedLink(isIt: (text: string) => boolean = isLink): Promise<string | null> {
  // A link that was copied as one is not a text for the system.
  const text = ((await Clipboard.getStringAsync().catch(() => "")) || (await Clipboard.getUrlAsync().catch(() => null)) || "").trim();
  return isIt(text) ? text : null;
}

/** Who sees how I rank a playlist, asked as it comes. Undefined: left without an answer. */
const askHidden = () =>
  new Promise<boolean | undefined>((answer) =>
    Alert.alert(
      t("Show this playlist on your page?"),
      t("Whoever sees your page then sees how you rank it. Its menu changes that at any time."),
      [
        { text: t("Show it"), onPress: () => answer(false) },
        { text: t("Only me"), onPress: () => answer(true) },
      ],
      { cancelable: true, onDismiss: () => answer(undefined) },
    ),
  );

/** Nothing can be read of it, until it is made public on Deezer: the same `link` then works. */
export class PrivateProfile extends ApiError {
  constructor(message: string, readonly link: string) {
    super(message, 404);
  }
}

/**
 * Opens what a link leads to: the invitation of a friend, or on Deezer an album or a playlist to rank, or a profile to choose from, whose number is enough.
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
      const id = deezerIdIn(text);
      const { kind, deezer_id } = id !== undefined ? { kind: "profile" as const, deezer_id: id } : await api.openDeezerLink(deezerLinkIn(text) ?? text.trim());
      if (kind !== "profile") {
        const isNew = !client.getQueryData(playlistsQuery.queryKey)?.some((p) => p.kind === kind && p.deezer_id === deezer_id);
        // Whoever has no account has no page: only the favourite tracks of someone are then hidden.
        const isHidden = kind === "playlist" && isNew && client.getQueryData(meQuery.queryKey)?.is_guest === false ? await askHidden() : undefined;
        return void (await add.mutateAsync({ kind, id: deezer_id, title: "", isHidden }));
      }
      const profile = await api.chooseDeezerProfile(deezer_id).catch((error: Error) => {
        throw isStatus(error, 404) ? new PrivateProfile(error.message, text) : error;
      });
      client.setQueryData(deezerProfileQuery.queryKey, profile);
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
      <Words style={styles.center}>{error ? error.message : isPending ? t("Opening the link") : t("It is open")}</Words>
      {!isPending && <Button title={error ? t("Try again") : t("Open it again")} kind="calm" onPress={() => mutate(link)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 18, paddingTop: 50, paddingHorizontal: SIDE },
  center: { textAlign: "center" },
});
