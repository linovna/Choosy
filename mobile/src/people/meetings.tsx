import type { Person } from "@choosy/shared/api";
import { percent, plural } from "@choosy/shared/format";
import { friendsQuery, similarPeopleQuery, suggestionsQuery, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Face } from "@/design/face";
import { Part, Shelf } from "@/design/part";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";
import { AskButton } from "@/people/ask";

interface Meeting {
  person: Person;
  why: string;
}

/** People I could get along with: those with friends in common first, then those with the same taste. Someone I just asked stays where they are, to change my mind. */
export function useMeetings(): Meeting[] {
  const { data: me } = useMe();
  const enabled = me !== undefined && !me.is_guest;
  const { data: suggestions } = useQuery({ ...suggestionsQuery, enabled });
  const { data: similar } = useQuery({ ...similarPeopleQuery, enabled });
  const { data: friends } = useQuery({ ...friendsQuery, enabled });
  const [seen, setSeen] = useState<Meeting[]>([]);
  if (!suggestions || !similar || !friends) return [];
  const now = new Map<number, Meeting>();
  for (const person of suggestions) now.set(person.user_id, { person, why: `${plural(person.nb_mutual_friends, "friend")} in common` });
  for (const person of similar)
    if (!now.has(person.user_id)) now.set(person.user_id, { person, why: person.compatibility === null ? "Close to your taste" : `${percent(person.compatibility)} the same taste` });
  const isAsked = (id: number) => friends.sent.some((p) => p.user_id === id);
  const all = seen.filter(({ person: { user_id } }) => now.has(user_id) || isAsked(user_id)).map((meeting) => now.get(meeting.person.user_id) ?? meeting);
  for (const [id, meeting] of now) if (!all.some(({ person }) => person.user_id === id)) all.push(meeting);
  if (all.length !== seen.length || all.some(({ person }, i) => person.user_id !== seen[i]!.person.user_id)) setSeen(all);
  return all;
}

/** Someone found, or offered. */
export function PersonRow({ person, detail }: { person: Person; detail?: string }) {
  const router = useRouter();
  return (
    <View style={styles.line}>
      <View style={styles.grows}>
        <Row before={<Face person={person} size={54} />} title={person.username} detail={detail} onPressIn={() => ahead.person(person)} onPress={() => router.push({ pathname: "/person/[code]", params: { code: person.code } })} />
      </View>
      <View style={styles.ask}>
        <AskButton person={person} />
      </View>
    </View>
  );
}

const FACE = 76;

/** The same, side by side at the end of a page. */
export function Meetings() {
  const router = useRouter();
  const meetings = useMeetings();
  if (meetings.length === 0) return null;
  return (
    <Part title="You could get along">
      <Shelf gap={10}>
        {meetings.map(({ person, why }) => (
          <View key={person.user_id} style={styles.card}>
            <Pressable accessibilityRole="button" onPressIn={() => ahead.person(person)} onPress={() => router.push({ pathname: "/person/[code]", params: { code: person.code } })} style={({ pressed }) => [styles.who, pressed && styles.pressed]}>
              <Face person={person} size={FACE} />
              <Words kind="strong" numberOfLines={1} style={styles.name}>
                {person.username}
              </Words>
              <Words kind="small" quiet numberOfLines={2} style={styles.center}>
                {why}
              </Words>
            </Pressable>
            <AskButton person={person} />
          </View>
        ))}
      </Shelf>
    </Part>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center" },
  grows: { flex: 1, minWidth: 0 },
  ask: { paddingRight: 20 },
  card: { width: 158, alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16, borderRadius: 26, backgroundColor: colors.card },
  who: { alignItems: "center" },
  pressed: { opacity: 0.6 },
  name: { paddingTop: 10 },
  center: { textAlign: "center" },
});
