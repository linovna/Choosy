import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";
import { Menu, MenuChoice, MenuContent, MenuRadioGroup, MenuTrigger } from "@/components/ui/menu";
import type { Member, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { membersQuery, memberTracksQuery, playlistsQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import type { Move } from "@choosy/shared/ranking";

const isShared = ({ role, nb_members }: Playlist) => role !== "viewer" && nb_members > 0;

/** My own ranking of the music on the page, when the page shows that of someone else. */
export function useMine({ kind, deezer_id, role }: Playlist) {
  const { data } = useQuery(playlistsQuery);
  if (role !== "viewer") return undefined;
  const same = data?.filter((p) => p.kind === kind && p.deezer_id === deezer_id) ?? [];
  return same.find((p) => p.role === "owner") ?? same[0];
}

/** The people who rank it together, and the one whose own ranking is on the page: in the address, so that it can be left with Back. */
export function useTogether(playlist: Playlist) {
  const by = Number(useSearchParams()[0].get("by"));
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: isShared(playlist) });
  return { members, chosen: isShared(playlist) ? members?.find((m) => m.user_id === by) : undefined };
}

/** In the address, in place of a person. */
const TOGETHER = "all";
const MINE = "mine";
const NOBODY = "none";

/**
 * The other ranking that the list is compared with. The ranking of someone else is compared with mine, and mine with the one we make
 * together, without asking for it: `with`, in the address, only holds another choice.
 */
export function useRival(playlist: Playlist) {
  const asked = useSearchParams()[0].get("with");
  const { pathname } = useLocation();
  const { data: me } = useMe();
  const { members, chosen } = useTogether(playlist);
  const mine = useMine(playlist);
  const id = playlist.playlist_id;
  // Without any duel, there is nothing to compare. Only the list has a column for it.
  const canCompare = !pathname.split("/")[3] && playlist.nb_comparisons > 0 && chosen?.nb_comparisons !== 0;
  const isMe = (m: Member) => m.user_id === me?.user_id;
  const others = members?.filter((m) => m !== chosen && m.nb_comparisons > 0) ?? [];
  const choices = !canCompare
    ? []
    : [
        ...(mine && mine.nb_comparisons > 0 ? [{ key: MINE, name: "You", who: "you", whose: "your", duels: mine.nb_comparisons, tracks: tracksQuery(mine.playlist_id) }] : []),
        ...(chosen ? [{ key: TOGETHER, name: "Together", who: "the average", whose: "the shared", duels: playlist.nb_comparisons, tracks: tracksQuery(id) }] : []),
        ...[...others.filter(isMe), ...others.filter((m) => !isMe(m))].map((m) => ({
          key: String(m.user_id),
          name: isMe(m) ? "You" : m.username,
          who: isMe(m) ? "you" : m.username,
          whose: isMe(m) ? "your" : `${m.username}’s`,
          duels: m.nb_comparisons,
          tracks: memberTracksQuery(id, m.user_id),
        })),
      ];
  const usual = playlist.role === "viewer" || (chosen && !isMe(chosen)) ? choices.find((c) => c.who === "you") : chosen && choices.find((c) => c.key === TOGETHER);
  const found = asked === NOBODY ? undefined : (choices.find((c) => c.key === asked) ?? usual);
  const { data, isError } = useQuery({ ...(found?.tracks ?? tracksQuery(id)), enabled: found !== undefined });
  // An extra: without it, the list is what it was.
  const rival = found && !(isError && !data) ? { ...found, tracks: data } : undefined;
  return { rival, choices, usual };
}

export type Rival = NonNullable<ReturnType<typeof useRival>["rival"]>;

/** The line of the banner that says what the list is compared with, and changes it. `children`: what it says without a comparison. */
export function ComparedWith({ playlist, children }: { playlist: Playlist; children?: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const { rival, choices, usual } = useRival(playlist);
  if (!rival && !(usual && params.has("with"))) return children;
  const choose = (key: string) => {
    const next = new URLSearchParams(params);
    if (key === usual?.key) next.delete("with");
    else next.set("with", key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  return (
    <Menu>
      <MenuTrigger className="-mx-1.5 -my-1 flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-foreground/15">
        <span className="min-w-0">
          {rival ? (
            <>
              Compared with <span className="font-semibold wrap-break-word text-foreground">{rival.who}</span>
            </>
          ) : (
            (children ?? "Not compared")
          )}
        </span>
        <ChevronDownIcon className="size-4 shrink-0" aria-hidden />
      </MenuTrigger>
      <MenuContent align="start" className="max-h-[min(24rem,55dvh)] w-60 overflow-y-auto">
        <MenuRadioGroup value={rival?.key ?? NOBODY} onValueChange={(key) => choose(key as string)}>
          {choices.map((c) => (
            <MenuChoice key={c.key} value={c.key} detail={plural(c.duels, "duel")}>
              {c.name}
            </MenuChoice>
          ))}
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
