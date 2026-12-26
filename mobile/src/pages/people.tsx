import { api, type Person } from "@choosy/shared/api";
import { friendsQuery, friendTastesQuery, groupsQuery, useAsks, useFriendsMutation, useMe } from "@choosy/shared/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, LittleButton } from "@/design/button";
import { Face } from "@/design/face";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { say } from "@/design/message";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { GroupRow } from "@/groups/group-row";
import { AskedRow } from "@/invite/asked";
import { Eyes } from "@/mascot/eyes";
import { Page } from "@/pages/page";
import { useFriendLines } from "@/people/circle";
import { useChallenge } from "@/people/challenge";
import { FriendRow } from "@/people/friend-row";
import { MapCard } from "@/people/map-card";
import { Meetings } from "@/people/meetings";

/** The closest ones only, so that the page has an end. One more is simply shown: the way to it would take as much room. */
const CLOSEST = 5;

/** My friends, how much we hear the same thing, and those who could become some. */
export function People() {
  const router = useRouter();
  const client = useQueryClient();
  const asked = useMe();
  const me = asked.data;
  const isKnown = me !== undefined && !me.is_guest;
  const known = useQuery({ ...friendsQuery, enabled: isKnown });
  const { data } = known;
  const friends = useFriendLines();
  const asks = useAsks();
  const [isRefreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([client.refetchQueries({ type: "active" }), client.refetchQueries({ queryKey: friendTastesQuery.queryKey })]).catch(() => undefined);
    setRefreshing(false);
  };
  if (!me) return <Page title="People"><Missing of={[asked]} /></Page>;
  if (me.is_guest) {
    return (
      <Page title="People">
        <Alone isGuest />
        <Groups />
      </Page>
    );
  }
  const isLong = (friends?.length ?? 0) > CLOSEST + 1;
  return (
    <Page title="People" buttons={[{ icon: "add", label: "Add a friend", onPress: () => router.push("/find") }]} onRefresh={refresh} isRefreshing={isRefreshing}>
      {data?.received.map((person) => <Request key={person.user_id} person={person} />)}
      {asks?.received.map((ask) => <AskedRow key={ask.token} ask={ask} />)}
      {!friends ? (
        <Missing of={[known]} />
      ) : friends.length === 0 ? (
        <Alone />
      ) : (
        <>
          <MapCard me={me} />
          <Part title="My friends" more={isLong ? { title: `See all ${friends.length}`, onPress: () => router.push("/friends") } : undefined}>
            {(isLong ? friends.slice(0, CLOSEST) : friends).map((friend) => (
              <FriendRow key={friend.person.user_id} friend={friend} />
            ))}
          </Part>
        </>
      )}
      <Groups canMake />
      <Meetings />
    </Page>
  );
}

/** Those I am in. `canMake`: a guest only joins. */
function Groups({ canMake = false }: { canMake?: boolean }) {
  const router = useRouter();
  const { data: groups } = useQuery(groupsQuery);
  if (!groups || (groups.length === 0 && !canMake)) return null;
  return (
    <Part title="My groups">
      {groups.map((group) => (
        <GroupRow key={group.code} group={group} />
      ))}
      {canMake && (
        <Row
          before={
            <View style={styles.plus}>
              <Icon name="plus" />
            </View>
          }
          title="New group"
          detail={groups.length === 0 ? "Friends or not, your duels make one ranking" : undefined}
          onPress={() => router.push("/group/new")}
        />
      )}
    </Part>
  );
}

/** Someone who waits for my answer. */
function Request({ person }: { person: Person }) {
  const router = useRouter();
  const accept = useFriendsMutation(api.acceptFriend);
  const decline = useFriendsMutation(api.removeFriend);
  const failed = { onError: ({ message }: Error) => say(message) };
  const { user_id, username, code } = person;
  return (
    <View style={styles.request}>
      <Row before={<Face person={person} size={54} />} title={username} detail="Wants to be your friend" onPressIn={() => ahead.person(person)} onPress={() => router.push({ pathname: "/person/[code]", params: { code } })} />
      <View style={styles.answers}>
        <LittleButton title="Decline" label={`Decline ${username}`} kind="calm" isBusy={decline.isPending} style={styles.answer} onPress={() => decline.mutate(user_id, failed)} />
        <LittleButton title="Accept" label={`Accept ${username}`} isBusy={accept.isPending} style={styles.answer} onPress={() => accept.mutate(user_id, { ...failed, onSuccess: () => say(`${username} is your friend`) })} />
      </View>
    </View>
  );
}

/** Without a friend yet: the eyes, and one thing to do. */
function Alone({ isGuest = false }: { isGuest?: boolean }) {
  const { best, challenge } = useChallenge();
  return (
    <View style={styles.alone}>
      <Eyes height={64} life="calm" />
      <View style={styles.words}>
        <Words kind="title" style={styles.question}>
          Who hears it{"\n"}like you?
        </Words>
        <Words quiet style={styles.center}>
          {isGuest ? "With an account, you can send a friend what you ranked, and see how much you agree." : best ? `Send ${best.title}, your best ranking` : "Rank the same music, then see how much you agree."}
        </Words>
      </View>
      <View style={styles.wide}>
        <Button title={isGuest ? "Create an account" : "Challenge a friend"} onPress={challenge} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  request: { marginTop: 4, marginBottom: 18, marginHorizontal: 16, paddingTop: 6, paddingBottom: 16, borderRadius: 26, backgroundColor: colors.card, overflow: "hidden" },
  answers: { flexDirection: "row", gap: 10, paddingHorizontal: 18, paddingTop: 4 },
  answer: { flex: 1, minHeight: 44, borderRadius: 22 },
  plus: { width: 54, height: 54, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  alone: { alignItems: "center", gap: 26, paddingTop: 64, paddingHorizontal: SIDE },
  words: { gap: 12 },
  question: { fontSize: 34, lineHeight: 37, textAlign: "center" },
  center: { textAlign: "center" },
  wide: { alignSelf: "stretch" },
});
