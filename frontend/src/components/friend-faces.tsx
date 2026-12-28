import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EllipsisIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { PersonRow } from "@/components/person-row";
import { Dialog } from "@/components/ui/dialog";
import type { FriendRanking, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { percent, plural, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { onIntent } from "@/lib/intent";
import { friendRankingsQuery, friendsQuery, prefetchPlaylist, useMe } from "@choosy/shared/queries";
import { useSameSection } from "@/lib/use-section";

const SHOWN = 5;
const FACE =
  "rounded-full ring-2 ring-page transition-transform hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 motion-reduce:transition-none";

const effort = (f: FriendRanking) => t("{duels}, {share} ranked", { duels: plural(f.nb_comparisons, "duel"), share: percent(f.placement_progress) });

interface FriendFacesProps {
  kind: Playlist["kind"];
  deezerId: number;
  /** The ranking on the page, when it may be that of a friend. */
  except?: number;
  className?: string;
}

/** The friends who rank this music too: each face opens their ranking. Nothing without any. */
export function FriendFaces({ kind, deezerId, except, className }: FriendFacesProps) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const to = useSameSection();
  const { data: me } = useMe();
  const registered = me !== undefined && !me.is_guest;
  // The side bar loads them anyway: without any friend, there is nothing to ask.
  const { data: mine } = useQuery({ ...friendsQuery, enabled: registered });
  const { data } = useQuery({ ...friendRankingsQuery(kind, deezerId), enabled: registered && (mine?.friends.length ?? 0) > 0 });
  const friends = data?.filter((f) => f.playlist_id !== except) ?? [];
  if (friends.length === 0) return null;

  const title =
    friends.length < (data?.length ?? 0)
      ? tn(friends.length, "{n} other friend ranked it", "{n} other friends ranked it")
      : tn(friends.length, "{n} friend ranked it", "{n} friends ranked it");
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <ul className="flex -space-x-2" aria-label={t("Friends who ranked it")}>
        {friends.slice(0, SHOWN).map((f) => (
          <li key={f.user_id} className="flex">
            <Link
              to={to(f.playlist_id)}
              className={cn("relative", FACE)}
              data-tip={t("{name}: {duels}, {share} ranked", { name: f.username, duels: plural(f.nb_comparisons, "duel"), share: percent(f.placement_progress) })}
              aria-label={t("{name}'s ranking", { name: f.username })}
              {...onIntent(() => prefetchPlaylist(client, f))}
            >
              <Avatar person={f} />
            </Link>
          </li>
        ))}
        {friends.length > SHOWN && (
          <li className="flex">
            <button type="button" onClick={() => setOpen(true)} className={cn("relative", FACE)} data-tip={t("See them all")} aria-label={t("See all the friends who ranked it")}>
              <span className="grid size-9 place-items-center rounded-full bg-elevated">
                <EllipsisIcon className="size-4" />
              </span>
            </button>
          </li>
        )}
      </ul>
      <p className="text-sm text-muted-foreground">{title}</p>
      <Dialog open={open} onOpenChange={setOpen} title={title}>
        <ul className="-mx-3 max-h-96 overflow-y-auto px-3">
          {friends.map((f) => (
            <PersonRow key={f.user_id} person={f} to={to(f.playlist_id)} detail={effort(f)} onOpen={() => setOpen(false)} />
          ))}
        </ul>
      </Dialog>
    </div>
  );
}
