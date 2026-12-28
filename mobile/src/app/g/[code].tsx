import { isStatus } from "@choosy/shared/account";
import { api } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { groupPreviewQuery, useIsSignedIn } from "@choosy/shared/queries";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Faces } from "@/design/face";
import { say } from "@/design/message";
import { Words } from "@/design/words";
import { enter } from "@/device/sign-out";
import { Stage } from "@/duel/stage";
import { Eyes } from "@/mascot/eyes";
import { goHome } from "@/pages/go-home";

/** Where the link of a group leads: its page for someone signed in, an invitation for the others. */
export default function JoinGroup() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const isSignedIn = useIsSignedIn();
  const asked = useQuery({ ...groupPreviewQuery(code), enabled: !isSignedIn });
  const join = useMutation({
    mutationFn: () => api.joinGroupAsGuest(code),
    onSuccess: ({ access_token, playlist_id }) => {
      enter(access_token);
      goHome(router);
      router.push({ pathname: "/group/[code]", params: { code } });
      if (playlist_id) router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
    },
    onError: (error) => say(error.message),
  });
  if (isSignedIn && join.isIdle) return <Redirect href={{ pathname: "/group/[code]", params: { code } }} />;
  const group = asked.data;
  if (!group) {
    const { error } = asked;
    const isGone = isStatus(error, 404);
    return (
      <Stage actions={error && !isGone ? <Button title={t("Try again")} onPress={() => void asked.refetch()} /> : <Button title={t("Back to Choosy")} kind={error ? "main" : "plain"} onPress={() => goHome(router)} />}>
        {error ? <Words kind="title" style={styles.center}>{isGone ? t("This group is gone") : error.message}</Words> : <ActivityIndicator size="large" />}
      </Stage>
    );
  }
  const { music, name, people, nb_people, is_full: isFull } = group;
  return (
    <Stage
      cover={music?.picture_med}
      actions={
        <>
          <Button title={isFull ? t("This group is full") : music ? t("Start") : t("Join")} isDuel={!!music && !isFull} isOff={isFull} isBusy={join.isPending} onPress={() => join.mutate()} />
          <Button title={t("I have an account")} kind="plain" onPress={() => router.push({ pathname: "/sign-in", params: { group: code } })} />
        </>
      }
    >
      <Eyes height={56} style={music ? styles.eyes : undefined} />
      {music && <Cover url={music.picture_big ?? music.picture_med} size={220} corner={6} />}
      <View style={styles.people}>
        <Faces people={people} size={36} />
      </View>
      <Words kind="title" style={styles.center}>{music ? t("Rank {title} with {name}", { title: music.title, name }) : t("Join {name}", { name })}</Words>
      <Words quiet style={[styles.center, styles.said]}>
        {t("{members}. Pick your favourites two songs at a time, and your duels count in the ranking of the group.", { members: plural(nb_people, "member") })}
      </Words>
    </Stage>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  // They stand on the cover: 8% is the margin under them in their drawing.
  eyes: { marginBottom: -14.5 },
  people: { paddingTop: 14 },
  // Three even lines.
  said: { paddingHorizontal: 24 },
});
