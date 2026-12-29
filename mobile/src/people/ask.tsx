import type { Person } from "@choosy/shared/api";
import { useFriendship } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, relationIn } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { Button, LittleButton } from "@/design/button";
import { say } from "@/design/message";
import { feel } from "@/device/feel";

/** What can be done to become friends with someone: nothing once we are. */
function useAsking(person: Person) {
  const { data: friends } = useQuery(friendsQuery);
  const { ask, accept, remove } = useFriendship();
  if (!friends) return null;
  const relation = relationIn(friends, person.user_id);
  if (relation === "friends") return null;
  const { username } = person;
  if (relation === "received") {
    return {
      relation,
      short: t("Accept"),
      long: t("Accept"),
      label: t("Accept {name}", { name: username }),
      onPress: () => {
        accept(person);
        say(t("{name} is your friend", { name: username }));
      },
    } as const;
  }
  const isSent = relation === "sent";
  return {
    relation,
    short: isSent ? t("Sent") : t("Add"),
    long: isSent ? t("Request sent") : t("Add friend"),
    label: isSent ? t("Take back the request to {name}", { name: username }) : t("Add {name}", { name: username }),
    onPress: () => {
      feel.touch();
      if (isSent) remove(person);
      else ask(person);
    },
  } as const;
}

/** In a list. Touched again, it takes the request back. */
export function AskButton({ person }: { person: Person }) {
  const asking = useAsking(person);
  // Always light in a list, where there are several.
  return asking && <LittleButton title={asking.short} label={asking.label} kind={asking.relation === "received" ? "main" : "calm"} isQuiet={asking.relation === "sent"} onPress={asking.onPress} />;
}

/** On their page, the whole width. */
export function LargeAskButton({ person }: { person: Person }) {
  const asking = useAsking(person);
  return asking && <Button title={asking.long} label={asking.label} kind={asking.relation === "sent" ? "calm" : "main"} onPress={asking.onPress} />;
}
