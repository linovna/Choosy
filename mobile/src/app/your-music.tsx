import { t } from "@choosy/shared/i18n";
import { useMutation } from "@tanstack/react-query";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { colors } from "@/design/theme";
import { lessons } from "@/duel/lessons";
import { FIRST_SONGS } from "@/first/songs";
import { Question } from "@/first/question";
import { beSomeone } from "@/music/bring";
import { goHome } from "@/pages/go-home";

/** Asked once of someone new, alone on its page: beside a wall of albums, nobody saw that their own music could come. */
export default function YourMusic() {
  const router = useRouter();
  // Whoever made an account first has not practised yet.
  const [isToPractise] = useState(lessons.isToPractise);
  const bring = useMutation({
    mutationFn: beSomeone,
    onSuccess: () => {
      goHome(router);
      router.push("/deezer");
    },
    onError: ({ message }) => say(message),
  });
  if (isToPractise) return <Redirect href="/practice" />;
  return (
    <Question title={t("Is your music on Deezer?")} words={t("Bring your playlists and your albums in one go.")} picture={<Bringing />}>
      <Button title={t("Yes, bring my music")} icon="deezer" isBusy={bring.isPending} onPress={() => bring.mutate()} />
      <Button title={t("No, pick albums")} kind="calm" isOff={bring.isPending} onPress={() => router.push({ pathname: "/by-heart", params: { asked: "yes" } })} />
    </Question>
  );
}

function Bringing() {
  const [left, right] = [FIRST_SONGS[0]!, FIRST_SONGS[4]!];
  return (
    <View style={styles.picture}>
      <Cover url={left.cover} size={128} corner={14} style={styles.left} />
      <Cover url={right.cover} size={128} corner={14} style={styles.right} />
      <View style={styles.logo}>
        <Icon name="deezer" size={46} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  left: { opacity: 0.55, transform: [{ rotate: "-7deg" }] },
  right: { opacity: 0.55, marginLeft: 6, transform: [{ rotate: "7deg" }] },
  logo: { position: "absolute", width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.purple, borderWidth: 5, borderColor: colors.page },
});
