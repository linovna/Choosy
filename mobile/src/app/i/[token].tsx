import { isStatus } from "@choosy/shared/account";
import { api, MAX_NAME_LENGTH, type Invite, type InviteComparison } from "@choosy/shared/api";
import { inviteComparisonQuery, inviteQuery, useIsSignedIn } from "@choosy/shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/design/button";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";
import { Field } from "@/design/field";
import { say } from "@/design/message";
import { useRoom } from "@/design/room";
import { Words } from "@/design/words";
import { enter } from "@/device/sign-out";
import { Stage } from "@/duel/stage";
import { pendingInvite } from "@/invite/pending";
import { Eyes, type EyesHandle } from "@/mascot/eyes";
import { goHome } from "@/pages/go-home";

/** Where the link of someone leads: a few duels on the same music, then how much we agree. */
export default function Invitation() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const isSignedIn = useIsSignedIn();
  const invite = useQuery({ ...inviteQuery(token), retry: (count, error) => count < 2 && !isStatus(error, 404) });
  const comparison = useQuery({ ...inviteComparisonQuery(token), enabled: isSignedIn, retry: (count, error) => count < 2 && !isStatus(error, 404) });
  const error = invite.error ?? (isSignedIn ? comparison.error : null);
  const mine = isSignedIn ? comparison.data : undefined;
  const leave = <Button title="Not now" kind="plain" onPress={() => goHome(router)} />;

  if (error) {
    const isGone = isStatus(error, 404);
    return (
      <Stage actions={isGone ? <Button title="Back to Choosy" onPress={() => goHome(router)} /> : <><Button title="Try again" onPress={() => void Promise.all([invite.refetch(), isSignedIn && comparison.refetch()])} />{leave}</>}>
        <Words kind="title" style={styles.center}>{isGone ? "This link no longer leads anywhere" : "This did not work"}</Words>
        <Words quiet style={styles.center}>{isGone ? "The ranking behind it is gone. You can still rank the same music." : error.message}</Words>
      </Stage>
    );
  }
  if (!invite.data || (isSignedIn && !mine)) {
    return (
      <Stage actions={leave}>
        <ActivityIndicator size="large" />
      </Stage>
    );
  }
  // My own link: who answered it.
  if (mine?.is_sender) return <Redirect href={{ pathname: "/answers/[token]", params: { token } }} />;
  if (mine?.compatibility) return <Redirect href={{ pathname: "/reveal/[token]", params: { token } }} />;
  if (mine?.needs_name) return <WhoAreYou token={token} sender={invite.data.sender} />;
  return <Welcome token={token} invite={invite.data} comparison={mine} />;
}

function Welcome({ token, invite, comparison }: { token: string; invite: Invite; comparison: InviteComparison | undefined }) {
  const { sender, title, artist, kind } = invite;
  const router = useRouter();
  const client = useQueryClient();
  const isSignedIn = useIsSignedIn();
  const { height } = useWindowDimensions();
  const width = useRoom();
  const eyes = useRef<EyesHandle>(null);
  useEffect(() => {
    const timer = setTimeout(() => eyes.current?.play("eager"), 900);
    return () => clearTimeout(timer);
  }, []);
  const isUnderWay = comparison?.has_joined === true && comparison.waiting_for === "me";
  /** They started over: only they can change it. */
  const waits = comparison?.waiting_for === "sender";
  // I had ranked it already: only my agreement is missing.
  const isReady = !!comparison?.playlist_id && comparison.waiting_for === null;
  const myId = comparison?.playlist_id;
  useEffect(() => {
    if (waits && myId) pendingInvite.forget(myId);
  }, [waits, myId]);

  const start = useMutation({
    mutationFn: async () => {
      if (isSignedIn) return api.startInvite(token);
      const started = await api.startInviteAsGuest(token);
      enter(started.access_token);
      return started;
    },
    onSuccess: async ({ playlist_id }) => {
      if (isReady) return client.invalidateQueries({ queryKey: ["invites", token] });
      void client.invalidateQueries({ queryKey: ["playlists"] });
      if (!waits) pendingInvite.remember(playlist_id, token);
      goHome(router);
      router.push({ pathname: "/duel/[id]", params: { id: playlist_id } });
    },
    onError: (error) => say(error.message),
  });

  const size = Math.min(width - 130, height * 0.34, 320);
  return (
    <Stage
      cover={invite.picture_med}
      actions={
        <>
          <Button title={isReady ? "See how much you agree" : isUnderWay || waits ? "Keep ranking" : "Start"} isBusy={start.isPending} onPress={() => start.mutate()} />
          {isSignedIn ? (
            <Button title="Not now" kind="plain" onPress={() => goHome(router)} />
          ) : (
            <Button title="I have an account" kind="plain" onPress={() => router.push({ pathname: "/sign-in", params: { invite: token } })} />
          )}
        </>
      }
    >
      <Eyes ref={eyes} height={56} style={styles.eyes} />
      <Cover url={invite.picture_big ?? invite.picture_med} size={size} corner={8} />
      <View style={styles.sender}>
        <Face person={sender} size={32} />
        <Words kind="strong" numberOfLines={1} style={styles.name}>
          {sender.username}
        </Words>
      </View>
      <Words kind="title" style={styles.center}>
        {waits ? `${sender.username} is ranking it again` : isUnderWay ? "A few more duels" : "Do we hear the same thing?"}
      </Words>
      <Words quiet style={styles.center}>
        {waits
          ? "Come back to this link once they are done, to see how much you agree."
          : isUnderWay
            ? `Then you see how much you agree with ${sender.username}.`
            : isReady
              ? `You ranked ${title} too.`
              : `${sender.username} ranked ${title}${kind === "album" && artist ? ` by ${artist}` : ""}. Pick your favourites two songs at a time, then see how much you agree.`}
      </Words>
    </Stage>
  );
}

/** A guest has no name, and the sender has to recognise them: asked when they want to see the result, not before. */
function WhoAreYou({ token, sender }: { token: string; sender: Invite["sender"] }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const answer = useMutation({
    mutationFn: () => api.nameInInvite(token, name.trim()),
    onSuccess: () => client.invalidateQueries({ queryKey: ["invites", token] }),
  });
  const submit = () => name.trim() && answer.mutate();
  return (
    <Stage actions={<Button title="See how much you agree" isOff={!name.trim()} isBusy={answer.isPending} onPress={submit} />}>
        <Face person={sender} size={72} />
        <Words kind="title" style={styles.center}>
          Your result is ready
        </Words>
        <View style={styles.field}>
          <Field label={`What does ${sender.username} call you?`} value={name} onChangeText={setName} maxLength={MAX_NAME_LENGTH} autoComplete="given-name" textContentType="givenName" autoFocus returnKeyType="done" onSubmitEditing={submit} error={answer.error?.message} />
        </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  // They stand on the cover: 8% is the margin under them in their drawing.
  eyes: { marginBottom: -14.5 },
  sender: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 14, maxWidth: "100%" },
  name: { flexShrink: 1 },
  field: { alignSelf: "stretch", paddingTop: 18 },
});
