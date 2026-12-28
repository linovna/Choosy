import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, type Person, type Playlist } from "@choosy/shared/api";
import { t } from "@choosy/shared/i18n";
import { useAsks, useAsksMutation } from "@choosy/shared/queries";

/** Asks a friend to rank a music of mine. Pressed again, it takes it back. */
export function AskToRank({ friend, playlist: { playlist_id, title } }: { friend: Person; playlist: Playlist }) {
  const onError = (error: Error) => toast.error(error.message);
  const asks = useAsks();
  const ask = useAsksMutation((userId: number) => api.askToRank(playlist_id, userId));
  const takeBack = useAsksMutation((userId: number) => api.takeBackAsk(playlist_id, userId));
  const wasAsked = asks?.sent.some((a) => a.playlist_id === playlist_id && a.user_id === friend.user_id) ?? false;
  // The button shows at once what was asked.
  const isAsked = ask.isPending || (wasAsked && !takeBack.isPending);
  return (
    <Button
      variant={isAsked ? "ghost" : "secondary"}
      size="sm"
      disabled={!asks}
      aria-label={isAsked ? t("Take back what you asked {name}", { name: friend.username }) : t("Ask {name} to rank {title}", { name: friend.username, title })}
      data-tip={isAsked ? t("Take it back") : undefined}
      className="min-w-18 shrink-0"
      onClick={() => {
        if (ask.isPending || takeBack.isPending) return;
        if (isAsked) takeBack.mutate(friend.user_id, { onError });
        else ask.mutate(friend.user_id, { onError });
      }}
    >
      {isAsked ? t("Asked") : t("Ask")}
    </Button>
  );
}
