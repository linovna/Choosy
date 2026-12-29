import { useRouter } from "expo-router";
import { clearSharedPayloads, getSharedPayloads } from "expo-sharing";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { Button } from "@/design/button";
import { Words } from "@/design/words";
import { Stage } from "@/duel/stage";
import { beSomeone } from "@/music/bring";
import { goHome } from "@/pages/go-home";
import { isLink, PrivateProfile, useOpenLink } from "@/pages/from-link";
import { t } from "@choosy/shared/i18n";

/** What the share menu of another app sent: an album or a playlist of Deezer arrives ready to rank. */
export default function Shared() {
  const router = useRouter();
  const [link] = useState(() => getSharedPayloads().map(({ value }) => value).find(isLink));
  const { mutate, error } = useOpenLink({ isFirst: true });
  useEffect(() => {
    clearSharedPayloads();
    // The server only opens a link for someone.
    if (link) void beSomeone().then(() => mutate(link), () => mutate(link));
  }, [link, mutate]);
  // How to make it public, then the same link again.
  useEffect(() => {
    if (!(error instanceof PrivateProfile)) return;
    goHome(router);
    router.push({ pathname: "/deezer", params: { refused: error.link } });
  }, [error, router]);
  const back = <Button title={t("Back to Choosy")} onPress={() => goHome(router)} />;
  if (!link) {
    return (
      <Stage actions={back}>
        <Words kind="title" style={styles.center}>{t("Nothing to rank there")}</Words>
        <Words quiet style={styles.center}>{t("Choosy opens the albums and the playlists of Deezer.")}</Words>
      </Stage>
    );
  }
  return (
    <Stage actions={error ? <><Button title={t("Try again")} onPress={() => mutate(link)} />{back}</> : null}>
      {error ? <Words style={styles.center}>{error.message}</Words> : <ActivityIndicator size="large" />}
    </Stage>
  );
}

const styles = StyleSheet.create({ center: { textAlign: "center" } });
