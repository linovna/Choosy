import { useRouter } from "expo-router";
import { clearSharedPayloads, getSharedPayloads } from "expo-sharing";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { Button } from "@/design/button";
import { Words } from "@/design/words";
import { Stage } from "@/duel/stage";
import { beSomeone } from "@/music/bring";
import { goHome } from "@/pages/go-home";
import { isLink, useOpenLink } from "@/pages/from-link";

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
  const back = <Button title="Back to Choosy" onPress={() => goHome(router)} />;
  if (!link) {
    return (
      <Stage actions={back}>
        <Words kind="title" style={styles.center}>Nothing to rank there</Words>
        <Words quiet style={styles.center}>Choosy opens the albums and the playlists of Deezer.</Words>
      </Stage>
    );
  }
  return (
    <Stage actions={error ? <><Button title="Try again" onPress={() => mutate(link)} />{back}</> : null}>
      {error ? <Words style={styles.center}>{error.message}</Words> : <ActivityIndicator size="large" />}
    </Stage>
  );
}

const styles = StyleSheet.create({ center: { textAlign: "center" } });
