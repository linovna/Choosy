import { friendsQuery, peopleSearchQuery, relationIn } from "@choosy/shared/queries";
import { useDebounced } from "@choosy/shared/use-debounced";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassButtons } from "@/design/glass";
import { Icon } from "@/design/icon";
import { Row } from "@/design/row";
import { Seek } from "@/design/seek";
import { colors, SIDE } from "@/design/theme";
import { Words } from "@/design/words";
import { useChallenge } from "@/people/challenge";
import { PersonRow, useMeetings } from "@/people/meetings";

/** Adding someone: a name to type or a link to send and, before the first letter, those I could get along with. `name`: already typed. */
export default function Find() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const [typed, setTyped] = useState(useLocalSearchParams<"/find", { name?: string }>().name ?? "");
  const text = typed.trim();
  return (
    <View style={[styles.all, { paddingTop: top }]}>
      <View style={styles.search}>
        <Seek value={typed} onChange={setTyped} hint="Name of a friend" label="Find someone by name" opensKeyboard style={styles.field} />
        <GlassButtons buttons={[{ icon: "cross", label: "Close", onPress: router.back }]} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 8, paddingBottom: bottom + 24 }}>
        {text ? <Found text={text} /> : <Before />}
      </ScrollView>
    </View>
  );
}

function Before() {
  const meetings = useMeetings();
  return (
    <>
      <SendLink detail="They rank it too, then you compare" />
      {meetings.length > 0 && (
        <Words kind="heading" style={styles.part}>
          You could get along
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
      title="Invite with a link"
      detail={detail}
      onPress={challenge}
    />
  );
}

function Found({ text }: { text: string }) {
  const asked = useDebounced(text, 250);
  const { data: people, error, isPlaceholderData, isFetching } = useQuery({ ...peopleSearchQuery(asked), placeholderData: keepPreviousData });
  const { data: friends } = useQuery(friendsQuery);
  if (error) return <Words style={styles.message}>{error.message}</Words>;
  if (!people || !friends) return <ActivityIndicator color={colors.quiet} style={styles.message} />;
  if (people.length === 0) {
    // Not said too early, while the name is still being typed.
    if (asked !== text || isPlaceholderData || isFetching) return <ActivityIndicator color={colors.quiet} style={styles.message} />;
    return (
      <>
        <Words kind="heading" style={styles.message}>
          No one called “{text}”
        </Words>
        <SendLink detail="Not on Choosy yet? They can play without an account" />
      </>
    );
  }
  const said = { friends: "Your friend", received: "Wants to be your friend", sent: undefined, none: undefined, self: undefined };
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
