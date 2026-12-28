import { api } from "@choosy/shared/api";
import { chosenNames } from "@choosy/shared/groups";
import { t } from "@choosy/shared/i18n";
import { groupQuery, useGroupMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Button } from "@/design/button";
import { say } from "@/design/message";
import { sendGroupLink } from "@/groups/links";
import { ChooseFriends, useChoice } from "@/people/choose";

/** Friends who are not in the group yet, and the link for anyone else. */
export default function InviteToGroup() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data: group } = useQuery(groupQuery(code));
  const choice = useChoice(group?.members.map((m) => m.user_id));
  const { chosen, clear } = choice;
  const invite = useGroupMutation(() => api.inviteToGroup(code, chosen.map((p) => p.user_id)));
  if (!group || !choice.friends) return null;
  const waits = new Set(group.waiting.map((p) => p.user_id));
  return (
    <ChooseFriends
      title={t("Invite to {group}", { group: group.name })}
      choice={choice}
      stateOf={({ user_id }) => (waits.has(user_id) ? t("Invitation sent") : undefined)}
      isOff={({ user_id }) => waits.has(user_id)}
    >
      {chosen.length > 0 ? (
        <Button title={t("Invite {names}", { names: chosenNames(chosen) })} isBusy={invite.isPending} onPress={() => invite.mutate(undefined, { onSuccess: clear, onError: (error) => say(error.message) })} />
      ) : (
        <Button title={t("Send a link")} kind="calm" onPress={() => void sendGroupLink(group)} />
      )}
    </ChooseFriends>
  );
}
