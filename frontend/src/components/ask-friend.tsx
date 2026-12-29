import { Button } from "@/components/ui/button";
import type { Person, Playlist } from "@choosy/shared/api";
import { useAskChange } from "@choosy/shared/changes";
import { t } from "@choosy/shared/i18n";
import { useAsks } from "@choosy/shared/queries";

/** Asks a friend to rank a music of mine. Pressed again, it takes it back. */
export function AskToRank({ friend, playlist: { playlist_id, title } }: { friend: Person; playlist: Playlist }) {
  const asks = useAsks();
  const { ask, takeBack } = useAskChange(playlist_id);
  const isAsked = asks?.sent.some((a) => a.playlist_id === playlist_id && a.user_id === friend.user_id) ?? false;
  return (
    <Button
      variant={isAsked ? "ghost" : "secondary"}
      size="sm"
      disabled={!asks}
      aria-label={isAsked ? t("Take back what you asked {name}", { name: friend.username }) : t("Ask {name} to rank {title}", { name: friend.username, title })}
      data-tip={isAsked ? t("Take it back") : undefined}
      className="min-w-18 shrink-0"
      onClick={() => (isAsked ? takeBack(friend) : ask([friend]))}
    >
      {isAsked ? t("Asked") : t("Ask")}
    </Button>
  );
}
