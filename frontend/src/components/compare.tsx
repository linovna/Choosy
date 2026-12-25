import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@choosy/shared/api";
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
export const TOGETHER = "all";
const MINE = "mine";

/** The other ranking that the list is compared with, in the address too. `whose` goes before "ranking" or "place". */
export function useRival(playlist: Playlist) {
  const asked = useSearchParams()[0].get("with");
  const { pathname } = useLocation();
  const { data: me } = useMe();
  const { members, chosen } = useTogether(playlist);
  const mine = useMine(playlist);
  const id = playlist.playlist_id;
  const member = members?.find((m) => String(m.user_id) === asked && m !== chosen && m.nb_comparisons > 0);
  const found =
    // Only the list has a column for it.
    pathname.split("/")[3] || !asked
      ? undefined
      : asked === MINE && mine && mine.nb_comparisons > 0
        ? { key: MINE, whose: "your", tracks: tracksQuery(mine.playlist_id) }
        : asked === TOGETHER && chosen && chosen.nb_comparisons > 0
          ? { key: TOGETHER, whose: "the shared", tracks: tracksQuery(id) }
          : member && (!chosen || chosen.nb_comparisons > 0)
            ? { key: asked, whose: member.user_id === me?.user_id ? "your" : `${member.username}’s`, tracks: memberTracksQuery(id, member.user_id) }
            : undefined;
  const { data, error, refetch } = useQuery({ ...(found?.tracks ?? tracksQuery(id)), enabled: found !== undefined });
  return { rival: found && { key: found.key, whose: found.whose, tracks: data, error, refetch } };
}

export type Rival = NonNullable<ReturnType<typeof useRival>["rival"]>;

const STAYS = { replace: true, preventScrollReset: true };

export function CompareLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} {...STAYS} className={buttonVariants({ variant: "secondary" })}>
      <ArrowUpDownIcon /> {children}
    </Link>
  );
}

/** The second line of the banner. */
export const Below = ({ children }: { children: ReactNode }) => <div className="mt-3 flex items-center gap-2 border-t border-foreground/15 pt-3">{children}</div>;

/** What the list is compared with. `to`: the same list, alone. */
export function Compared({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Below>
      <ArrowUpDownIcon className="ml-1 size-4 shrink-0" aria-hidden />
      <span className="shrink-0 text-sm font-semibold">Compared with</span>
      <span className="flex min-w-0 flex-1 text-sm font-semibold">{children}</span>
      <Link to={to} {...STAYS} aria-label="Stop comparing" data-tip="Stop comparing" className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "text-foreground")}>
        <XIcon />
      </Link>
    </Below>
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
