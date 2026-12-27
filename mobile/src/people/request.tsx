import { api, type Person } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useFriendsMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Face, Faces } from "@/design/face";
import { Icon } from "@/design/icon";
import { say } from "@/design/message";
import { Round } from "@/design/round";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";
import { Words } from "@/design/words";
import { ahead } from "@/device/ahead";

/** Someone who waits for my answer. */
function useRequest(person: Person) {
  const router = useRouter();
  const accept = useFriendsMutation(api.acceptFriend);
  const decline = useFriendsMutation(api.removeFriend);
  const failed = { onError: ({ message }: Error) => say(message) };
  const { user_id, username, code } = person;
  return {
    accept: { label: t("Accept {name}", { name: username }), isBusy: accept.isPending, onPress: () => accept.mutate(user_id, { ...failed, onSuccess: () => say(t("{name} is your friend", { name: username })) }) },
    decline: { label: t("Decline {name}", { name: username }), isBusy: decline.isPending, onPress: () => decline.mutate(user_id, failed) },
    row: { title: username, detail: t("Wants to be your friend"), onPressIn: () => ahead.person(person), onPress: () => router.push({ pathname: "/person/[code]", params: { code } }) },
  };
}

/** The only one, above my friends. */
export function RequestCard({ person }: { person: Person }) {
  const { accept, decline, row } = useRequest(person);
  return (
    <View style={styles.card}>
      <Row before={<Face person={person} size={54} />} {...row} />
      <View style={styles.answers}>
        <LittleButton title={t("Decline")} kind="calm" {...decline} style={styles.answer} />
        <LittleButton title={t("Accept")} {...accept} style={styles.answer} />
      </View>
    </View>
  );
}

/** Among all of them. */
export function RequestRow({ person }: { person: Person }) {
  const { accept, decline, row } = useRequest(person);
  return (
    <View style={styles.beside}>
      <View style={styles.grows}>
        <Row before={<Face person={person} size={54} />} {...row} />
      </View>
      <Round icon="cross" {...decline} />
      <Round icon="check" kind="main" {...accept} />
    </View>
  );
}

/** Several that wait, in one line: however many they are, my friends stay in sight. */
export function Several({ people, title, detail, onPress }: { people: Person[]; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} onPress={onPress} style={({ pressed }) => [styles.several, pressed && styles.pressed]}>
      <Faces people={people.slice(0, 3)} size={40} around={colors.card} />
      <View style={styles.grows}>
        <Words kind="strong" numberOfLines={1}>
          {title}
        </Words>
        <Words kind="small" quiet numberOfLines={1}>
          {detail}
        </Words>
      </View>
      <Icon name="next" size={20} color={colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 4, marginBottom: 18, marginHorizontal: 16, paddingTop: 6, paddingBottom: 16, borderRadius: 26, backgroundColor: colors.card, overflow: "hidden" },
  answers: { flexDirection: "row", gap: 10, paddingHorizontal: 18, paddingTop: 4 },
  answer: { flex: 1, minHeight: 44, borderRadius: 22 },
  several: { marginTop: 4, marginBottom: 12, marginHorizontal: 16, borderRadius: 26, backgroundColor: colors.card, flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, paddingVertical: 14, paddingLeft: 18, paddingRight: 16 },
  pressed: { opacity: 0.6 },
  beside: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 16 },
  grows: { flex: 1, minWidth: 0 },
});
