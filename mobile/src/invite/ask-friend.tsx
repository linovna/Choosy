import type { Person } from "@choosy/shared/api";
import { useAskChange } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { useAsks } from "@choosy/shared/queries";
import { LittleButton } from "@/design/button";
import { feel } from "@/device/feel";

/** Asks a friend to rank a music of mine. Touched again, it takes it back. */
export function AskToRank({ friend, id, title }: { friend: Person; /** My ranking. */ id: number; title: string }) {
  const asks = useAsks();
  const { ask, takeBack } = useAskChange(id);
  const isAsked = asks?.sent.some((a) => a.playlist_id === id && a.user_id === friend.user_id) ?? false;
  return (
    <LittleButton
      title={isAsked ? t("Asked") : t("Ask")}
      label={isAsked ? t("Take back what you asked {name}", { name: friend.username }) : t("Ask {name} to rank {title}", { name: friend.username, title })}
      kind="calm"
      isQuiet={isAsked}
      onPress={() => {
        feel.touch();
        if (!asks) return;
        if (isAsked) takeBack(friend);
        else ask([friend]);
      }}
    />
  );
}
