import { api, type GroupInvited } from "@choosy/shared/api";
import { usePutGroupInviteAway } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { useGroupMutation } from "@choosy/shared/queries";
import { useRouter } from "expo-router";
import { Circle } from "@/design/face";
import { say } from "@/design/message";
import { Alone } from "@/design/part";
import { Round } from "@/design/round";
import { Row } from "@/design/row";

function useInvited({ group: { code, name } }: GroupInvited) {
  const router = useRouter();
  const see = () => router.push({ pathname: "/group/[code]", params: { code } });
  const join = useGroupMutation(() => api.joinGroup(code));
  const away = usePutGroupInviteAway();
  return {
    see,
    join: { label: t("Join {name}", { name }), isBusy: join.isPending, onPress: () => join.mutate(undefined, { onSuccess: see, onError: ({ message }) => say(message) }) },
    away: { label: t("Decline {name}", { name }), onPress: () => away(code) },
  };
}

/** A friend invites me to a group: the only one, above my friends. */
export function InvitedCard({ invited }: { invited: GroupInvited }) {
  return (
    <Alone>
      <InvitedRow invited={invited} />
    </Alone>
  );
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
          <Round icon="check" kind="main" {...join} />
        </>
      }
    />
  );
}
