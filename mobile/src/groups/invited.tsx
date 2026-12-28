import { api, type GroupInvited } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation, usePutGroupInviteAway } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { LittleButton } from "@/design/button";
import { Circle, Face } from "@/design/face";
import { say } from "@/design/message";
import { Round } from "@/design/round";
import { Row } from "@/design/row";
import { colors } from "@/design/theme";

const failed = { onError: ({ message }: Error) => say(message) };

function useInvited({ group: { code, name } }: GroupInvited) {
  const router = useRouter();
  const see = () => router.push({ pathname: "/group/[code]", params: { code } });
  const join = useGroupMutation(() => api.joinGroup(code));
  const away = usePutGroupInviteAway();
  return {
    see,
    join: { title: t("Join"), label: t("Join {name}", { name }), isBusy: join.isPending, onPress: () => join.mutate(undefined, { ...failed, onSuccess: see }) },
    away: { label: t("Not now, {group}", { group: name }), isBusy: away.isPending, onPress: () => away.mutate(code, failed) },
  };
}

/** A friend invites me to a group: the only one, above my friends. */
export function InvitedCard({ invited }: { invited: GroupInvited }) {
  const { sender, group } = invited;
  const { see, join, away } = useInvited(invited);
  return (
    <View style={styles.card}>
      <Row before={<Face person={sender} size={54} />} title={sender.username} detail={t("Invites you to {group}", { group: group.name })} after={<Circle people={group.people} size={48} />} onPress={see} />
      <View style={styles.answers}>
        <LittleButton title={t("Not now")} kind="calm" {...away} style={styles.answer} />
        <LittleButton {...join} style={styles.answer} />
      </View>
    </View>
  );
}

/** Among all of them. */
export function InvitedRow({ invited }: { invited: GroupInvited }) {
  const { sender, group } = invited;
  const { see, join, away } = useInvited(invited);
  return (
    <View style={styles.beside}>
      <View style={styles.grows}>
        <Row before={<Circle people={group.people} size={54} />} title={group.name} detail={t("{name} invites you", { name: sender.username })} onPress={see} />
      </View>
      <Round icon="cross" {...away} />
      <LittleButton {...join} style={styles.inRow} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 4, marginBottom: 18, marginHorizontal: 16, paddingTop: 6, paddingBottom: 16, borderRadius: 26, backgroundColor: colors.card, overflow: "hidden" },
  answers: { flexDirection: "row", gap: 10, paddingHorizontal: 18, paddingTop: 4 },
  answer: { flex: 1, minHeight: 44, borderRadius: 22 },
  beside: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 16 },
  grows: { flex: 1, minWidth: 0 },
  inRow: { minHeight: 44, borderRadius: 22 },
});
