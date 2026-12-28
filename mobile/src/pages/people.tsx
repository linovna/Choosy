import type { AskReceived, GroupInvited, Person } from "@choosy/shared/api";
import { namesOf } from "@choosy/shared/format";
import { sendersOf } from "@choosy/shared/home-news";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, groupsQuery, useAsks, useGroupInvites, useMe } from "@choosy/shared/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/design/button";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { Part } from "@/design/part";
import { Row } from "@/design/row";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { GroupRow } from "@/groups/group-row";
import { InvitedCard } from "@/groups/invited";
import { AskedCard } from "@/invite/asked";
import { Eyes } from "@/mascot/eyes";
import { Page } from "@/pages/page";
import { useFriendLines } from "@/people/circle";
import { useChallenge } from "@/people/challenge";
import { FriendRow } from "@/people/friend-row";
import { MapCard } from "@/people/map-card";
import { Meetings } from "@/people/meetings";
import { RequestCard, Several } from "@/people/request";

/** Of my friends, the closest ones only, and the latest of my groups, so that the page has an end. One more is simply shown: the way to it would take as much room. */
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
  const invites = useGroupInvites();
  const refresh = () => client.refetchQueries({ type: "active" });
  if (!me) return <Page title={t("People // a page")}><Missing of={[asked]} /></Page>;
  if (me.is_guest) {
    return (
      <Page title={t("People // a page")}>
        <Alone isGuest />
        <Groups />
      </Page>
    );
  }
  const isLong = (friends?.length ?? 0) > CLOSEST + 1;
  return (
    <Page title={t("People // a page")} buttons={[{ icon: "add", label: t("Add a friend"), onPress: () => router.push("/find") }]} onRefresh={refresh}>
      <Waiting requests={data?.received ?? []} invites={invites ?? []} asks={asks?.received ?? []} />
      {!friends ? (
        <Missing of={[known]} />
      ) : friends.length === 0 ? (
        <>
          <Alone />
          <Groups canMake />
        </>
      ) : (
        <>
          <MapCard me={me} />
          <Groups canMake />
          <Part title={t("My friends")} more={isLong ? { title: t("See all {n}", { n: friends.length }), onPress: () => router.push("/friends") } : undefined}>
            {(isLong ? friends.slice(0, CLOSEST) : friends).map((friend) => (
              <FriendRow key={friend.person.user_id} friend={friend} />
            ))}
          </Part>
        </>
      )}
      <Meetings />
    </Page>
  );
}

/** Those I am in. `canMake`: a guest only joins. */
function Groups({ canMake = false }: { canMake?: boolean }) {
  const router = useRouter();
  const { data: groups } = useQuery(groupsQuery);
  if (!groups || (groups.length === 0 && !canMake)) return null;
  const isLong = groups.length > CLOSEST + 1;
  return (
    <Part title={t("My groups")} more={isLong ? { title: t("See all {n}", { n: groups.length }), onPress: () => router.push("/groups") } : undefined}>
      {(isLong ? groups.slice(0, CLOSEST) : groups).map((group) => (
        <GroupRow key={group.code} group={group} />
      ))}
      {canMake && (
        <Row
          before={
            <View style={styles.plus}>
              <Icon name="plus" />
            </View>
          }
          title={t("New group")}
          detail={groups.length === 0 ? t("Friends or not, your duels make one ranking") : undefined}
          onPress={() => router.push("/group/new")}
        />
      )}
    </Part>
  );
}

/** What waits for my answer. Of each kind, one is answered here; several are one line, which opens them all. */
function Waiting({ requests, invites, asks }: { requests: Person[]; invites: GroupInvited[]; asks: AskReceived[] }) {
  const router = useRouter();
  const senders = sendersOf(asks);
  const inviters = sendersOf(invites);
  const [person] = requests;
  const [invited] = invites;
  const [ask] = asks;
  return (
    <>
      {requests.length > 1 ? (
        <Several people={requests} title={t("{n} friend requests", { n: requests.length })} detail={namesOf(requests.map((p) => p.username))} onPress={() => router.push("/requests")} />
      ) : (
        person && <RequestCard key={person.user_id} person={person} />
      )}
      {invites.length > 1 ? (
        <Several people={inviters} title={t("{n} groups invite you", { n: invites.length })} detail={namesOf(inviters.map((p) => p.username))} onPress={() => router.push("/group-invites")} />
      ) : (
        invited && <InvitedCard key={invited.group.code} invited={invited} />
      )}
      {asks.length > 1 ? (
        <Several people={senders} title={t("{n} to rank for your friends", { n: asks.length })} detail={namesOf(senders.map((p) => p.username))} onPress={() => router.push("/asks")} />
      ) : (
        ask && <AskedCard key={ask.token} ask={ask} />
      )}
    </>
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
          {t("Who hears it\nlike you?")}
        </Words>
        <Words quiet style={styles.center}>
          {isGuest ? t("With an account, you can send a friend what you ranked, and see how much you agree.") : best ? t("Send {title}, your best ranking", { title: best.title }) : t("Rank the same music, then see how much you agree.")}
        </Words>
      </View>
      <View style={styles.wide}>
        <Button title={isGuest ? t("Create an account") : t("Challenge a friend")} onPress={challenge} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plus: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  alone: { alignItems: "center", gap: 26, paddingTop: 64, paddingHorizontal: SIDE },
  words: { gap: 12 },
  question: { fontSize: 34, lineHeight: 37, textAlign: "center" },
  center: { textAlign: "center" },
  wide: { alignSelf: "stretch" },
});
