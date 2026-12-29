import { api, type GroupInvited } from "@choosy/shared/api";
import { usePutGroupInviteAway } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { StyleSheet } from "react-native";
import { LittleButton } from "@/design/button";
import { Circle } from "@/design/face";
import { say } from "@/design/message";
import { Offer, OFFERED } from "@/design/offer";
import { Round } from "@/design/round";
import { Row } from "@/design/row";

function useInvited({ group: { code, name } }: GroupInvited) {
  const router = useRouter();
  const see = () => router.push({ pathname: "/group/[code]", params: { code } });
  const join = useGroupMutation(() => api.joinGroup(code));
  const away = usePutGroupInviteAway();
  return {
    see,
    join: { title: t("Join"), label: t("Join {name}", { name }), isBusy: join.isPending, onPress: () => join.mutate(undefined, { onSuccess: see, onError: ({ message }) => say(message) }) },
    away: { label: t("Decline {name}", { name }), onPress: () => away(code) },
  };
}

/** A friend invites me to a group: the only one, above my friends. Its faces say who is in it. */
export function InvitedCard({ invited }: { invited: GroupInvited }) {
  const { sender, group } = invited;
  const { see, join, away } = useInvited(invited);
  return <Offer picture={<Circle people={group.people} size={OFFERED} />} title={group.name} detail={t("{name} invites you", { name: sender.username })} yes={join} no={away} onPress={see} />;
}

/** Among all of them. */
export function InvitedRow({ invited }: { invited: GroupInvited }) {
  const { sender, group } = invited;
  const { see, join, away } = useInvited(invited);
  return (
    <Row
      before={<Circle people={group.people} size={54} />}
      title={group.name}
      detail={t("{name} invites you", { name: sender.username })}
      onPress={see}
      aside={
        <>
          <Round icon="cross" kind="bare" {...away} />
          <LittleButton {...join} style={styles.inRow} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  inRow: { minHeight: 44, borderRadius: 22 },
});
