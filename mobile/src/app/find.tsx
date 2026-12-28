import { t } from "@choosy/shared/i18n";
import { friendsQuery, peopleSearchQuery, relationIn } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInRoom } from "@/design/room";
import { GlassButtons } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Missing } from "@/design/missing";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { goBack } from "@/pages/go-home";
import { useChallenge } from "@/people/challenge";
import { PersonRow, useMeetings } from "@/people/meetings";

/** Adding someone: a name to type or a link to send and, before the first letter, those I could get along with. `name`: already typed. */
export default function Find() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const inRoom = useInRoom();
  const [typed, setTyped] = useState(useLocalSearchParams<"/find", { name?: string }>().name ?? "");
  const text = typed.trim();
  return (
    <View style={[styles.all, { paddingTop: top }]}>
      <View style={[styles.search, inRoom]}>
        <Seek value={typed} onChange={setTyped} hint={t("Name of a friend")} label={t("Find someone by name")} opensKeyboard style={styles.field} />
        <GlassButtons buttons={[{ icon: "cross", label: t("Close"), onPress: () => goBack(router) }]} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ ...inRoom, paddingTop: 8, paddingBottom: bottom + 24 }}>
        {text ? <Found text={text} /> : <Before />}
      </ScrollView>
    </View>
  );
}

function Before() {
  const meetings = useMeetings();
  return (
    <>
      <SendLink detail={t("They rank the same music, then you compare")} />
      {meetings.length > 0 && (
        <Words kind="heading" style={styles.part}>
          {t("You could get along")}
        </Words>
      )}
      {meetings.map(({ person, why }) => (
        <PersonRow key={person.user_id} person={person} detail={why} />
      ))}
    </>
  );
}

function SendLink({ detail }: { detail: string }) {
  const { challenge } = useChallenge();
  return (
    <Row
      before={
        <View style={styles.icon}>
          <Icon name="send" size={24} />
        </View>
      }
      title={t("Invite with a link")}
      detail={detail}
      onPress={challenge}
    />
  );
}

function Found({ text }: { text: string }) {
  const asked = useDebounced(text, 250);
  const search = useQuery({ ...peopleSearchQuery(asked), placeholderData: keepPreviousData });
  const known = useQuery(friendsQuery);
  const { data: people, isPlaceholderData, isFetching } = search;
  const friends = known.data;
  if (!people || !friends) return <Missing of={[search, known]} />;
  if (people.length === 0) {
    // Not said too early, while the name is still being typed.
    if (asked !== text || isPlaceholderData || isFetching) return <ActivityIndicator color={colors.quiet} style={styles.message} />;
    return (
      <>
        <Words kind="heading" style={styles.message}>
          {t("No one called “{name}”", { name: text })}
        </Words>
        <SendLink detail={t("Not on Choosy yet? They can play without an account")} />
      </>
    );
  }
  const said = { friends: t("Your friend"), received: t("Wants to be your friend"), sent: undefined, none: undefined, self: undefined };
  return people.map((person) => <PersonRow key={person.user_id} person={person} detail={said[relationIn(friends, person.user_id)]} />);
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: colors.page },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 56, paddingLeft: SIDE, paddingRight: 12 },
  field: { flex: 1 },
  part: { paddingHorizontal: SIDE, paddingTop: 26, paddingBottom: 8 },
  icon: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised },
  message: { padding: 30, textAlign: "center" },
});
