import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from "lucide-react";
import { useLocation, useSearchParams } from "react-router";
import { Menu, MenuChoice, MenuContent, MenuRadioGroup, MenuTrigger } from "@/components/ui/menu";
import type { Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { playlistsQuery, tracksQuery } from "@choosy/shared/queries";
import type { Move } from "@choosy/shared/ranking";

/** My own ranking of the music on the page, when the page shows that of someone else. */
export function useMine({ kind, deezer_id, role }: Playlist) {
  const { data } = useQuery(playlistsQuery);
  return role === "viewer" ? data?.find((p) => p.kind === kind && p.deezer_id === deezer_id) : undefined;
}

/** In the address, for a list alone. */
const NOBODY = "none";

/**
 * My ranking, next to that of someone else or, `ofFriends`, to the one we make together. Without asking for it: `with`, in the
 * address, only says that it is not wanted.
 */
export function useRival(playlist: Playlist, ofFriends = false) {
  const isWanted = useSearchParams()[0].get("with") !== NOBODY;
  const { pathname } = useLocation();
  const theirs = useMine(playlist);
  const mine = playlist.role === "viewer" ? theirs : playlist;
  // Without any duel, there is nothing to compare. Only a list has a column for it.
  const canCompare = (mine?.nb_comparisons ?? 0) > 0 && (ofFriends || (playlist.role === "viewer" && !pathname.split("/")[3] && playlist.nb_comparisons > 0));
  const { data, isError } = useQuery({ ...tracksQuery(mine?.playlist_id ?? 0), enabled: canCompare && isWanted });
  // An extra: without it, the list is what it was.
  const rival = canCompare && isWanted && !(isError && !data) ? { whose: "your", tracks: data } : undefined;
  return { rival, canCompare, duels: mine?.nb_comparisons ?? 0 };
}

export type Rival = NonNullable<ReturnType<typeof useRival>["rival"]>;

/** Says that a list is compared with my ranking, and stops it. */
export function ComparedWith({ playlist, ofFriends }: { playlist: Playlist; ofFriends?: boolean }) {
  const [params, setParams] = useSearchParams();
  const { rival, canCompare, duels } = useRival(playlist, ofFriends);
  if (!canCompare) return null;
  const choose = (key: string) => {
    const next = new URLSearchParams(params);
    if (key === NOBODY) next.set("with", key);
    else next.delete("with");
    setParams(next, { replace: true, preventScrollReset: true });
  };
  return (
    <Menu>
      <MenuTrigger className="-mx-1.5 -my-1 flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-foreground/15">
        <span className="min-w-0">
          {rival ? (
            <>
              Compared with <span className="font-semibold text-foreground">you</span>
            </>
          ) : (
            "Not compared"
          )}
        </span>
        <ChevronDownIcon className="size-4 shrink-0" aria-hidden />
      </MenuTrigger>
      <MenuContent align="start" className="w-60">
        <MenuRadioGroup value={rival ? "me" : NOBODY} onValueChange={(key) => choose(key as string)}>
          <MenuChoice value="me" detail={plural(duels, "duel")}>
            You
          </MenuChoice>
          <MenuChoice value={NOBODY} detail="Only the ranking">
            Nobody
          </MenuChoice>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

/** How many places a track is above or below where the other ranking has it. */
export function Moved({ move, whose }: { move: Move | undefined; whose: string }) {
  if (!move)
    return (
      <span className="text-muted-foreground" data-tip={`No place in ${whose} ranking yet`}>
        <span aria-hidden>–</span>
        <span className="sr-only">No place in {whose} ranking yet</span>
      </span>
    );
  const { place, up } = move;
  const words = up === 0 ? `The same place as in ${whose} ranking` : `${plural(Math.abs(up), "place")} ${up > 0 ? "higher" : "lower"} than in ${whose} ranking`;
  const Arrow = up > 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      className={cn("flex items-center justify-center gap-0.5 font-semibold", up > 0 ? "text-success" : up < 0 ? "text-destructive" : "text-muted-foreground")}
      data-tip={up === 0 ? words : `${words}, where it is number ${place}`}
    >
      {up === 0 ? (
        <span aria-hidden>=</span>
      ) : (
        <>
          <Arrow className="size-3.5" strokeWidth={3} aria-hidden />
          <span aria-hidden>{Math.abs(up)}</span>
        </>
      )}
      <span className="sr-only">{words}</span>
    </span>
  );
}
