import { api, type Person } from "@choosy/shared/api";
import { friendsQuery, relationIn, useFriendsMutation } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { Button, LittleButton } from "@/design/button";
import { say } from "@/design/message";
import { feel } from "@/device/feel";

const failed = { onError: ({ message }: Error) => say(message) };

/** What can be done to become friends with someone: nothing once we are. */
function useAsking(person: Pick<Person, "user_id" | "code" | "username">) {
  const { data: friends } = useQuery(friendsQuery);
  const add = useFriendsMutation(api.addFriend);
  const accept = useFriendsMutation(api.acceptFriend);
  const takeBack = useFriendsMutation(api.removeFriend);
  if (!friends) return null;
  const relation = relationIn(friends, person.user_id);
  if (relation === "friends") return null;
  const { username } = person;
  if (relation === "received") {
    return {
      kind: "main",
      short: "Accept",
      long: "Accept",
      label: `Accept ${username}`,
      isBusy: accept.isPending,
      onPress: () => accept.mutate(person.user_id, { ...failed, onSuccess: () => say(`${username} is your friend`) }),
    } as const;
  }
  // The button shows at once what was asked.
  const isSent = add.isPending || (relation === "sent" && !takeBack.isPending);
  return {
    kind: isSent ? "calm" : "main",
    short: isSent ? "Sent" : "Add",
    long: isSent ? "Request sent" : "Add friend",
    label: isSent ? `Take back the request to ${username}` : `Add ${username}`,
    isBusy: false,
    onPress: () => {
      feel.touch();
      if (add.isPending || takeBack.isPending) return;
      if (isSent) takeBack.mutate(person.user_id, failed);
      else add.mutate(person.code, failed);
    },
  } as const;
}

/** In a list. Touched again, it takes the request back. */
export function AskButton({ person }: { person: Person }) {
  const asking = useAsking(person);
  // Always light in a list, where there are several.
  return asking && <LittleButton title={asking.short} label={asking.label} kind={asking.short === "Accept" ? "main" : "calm"} isQuiet={asking.short === "Sent"} isBusy={asking.isBusy} onPress={asking.onPress} />;
}

/** On their page, the whole width. */
export function LargeAskButton({ person }: { person: Person }) {
  const asking = useAsking(person);
  return asking && <Button title={asking.long} label={asking.label} kind={asking.kind} isBusy={asking.isBusy} onPress={asking.onPress} />;
}
