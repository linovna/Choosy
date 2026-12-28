import { api, type Person } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useAsks, useAsksMutation } from "@choosy/shared/queries";
import { LittleButton } from "@/design/button";
import { say } from "@/design/message";
import { feel } from "@/device/feel";

const failed = { onError: ({ message }: Error) => say(message) };

/** Asks a friend to rank a music of mine. Touched again, it takes it back. */
export function AskToRank({ friend, id, title, onAsked }: { friend: Person; /** My ranking. */ id: number; title: string; onAsked?: () => void }) {
  const asks = useAsks();
  const ask = useAsksMutation((userId: number) => api.askToRank(id, userId));
  const takeBack = useAsksMutation((userId: number) => api.takeBackAsk(id, userId));
  const wasAsked = asks?.sent.some((a) => a.playlist_id === id && a.user_id === friend.user_id) ?? false;
  // The button shows at once what was asked.
  const isAsked = ask.isPending || (wasAsked && !takeBack.isPending);
  return (
    <LittleButton
      title={isAsked ? t("Asked") : t("Ask")}
      label={isAsked ? t("Take back what you asked {name}", { name: friend.username }) : t("Ask {name} to rank {title}", { name: friend.username, title })}
      kind="calm"
      isQuiet={isAsked}
      onPress={() => {
        feel.touch();
        if (!asks || ask.isPending || takeBack.isPending) return;
        if (isAsked) takeBack.mutate(friend.user_id, failed);
        else ask.mutate(friend.user_id, { ...failed, onSuccess: onAsked });
      }}
    />
  );
}
