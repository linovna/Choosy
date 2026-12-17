import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UsersIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import { RankingBanner } from "@/components/whose-ranking";
import type { Member, Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
import { onIntent } from "@/lib/intent";
import { membersQuery, memberTracksQuery, useMe } from "@/lib/queries";

const isShared = ({ role, nb_members }: Playlist) => role !== "viewer" && nb_members > 0;

/** The people who rank it together, and the one whose own ranking is on the page: in the address, so that it can be left with Back. */
export function useTogether(playlist: Playlist) {
  const by = Number(useSearchParams()[0].get("by"));
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: isShared(playlist) });
  return { members, chosen: isShared(playlist) ? members?.find((m) => m.user_id === by) : undefined };
}

/** Says whose shared ranking this is and who makes it, and shows what each of them thinks. */
export function SharedRanking({ playlist }: { playlist: Playlist }) {
  const { playlist_id: id, owner, role } = playlist;
  const { data: me } = useMe();
  const client = useQueryClient();
  const { members, chosen } = useTogether(playlist);
  // Only these two views show the ranking of one person.
  const { pathname } = useLocation();
  const view = pathname.endsWith("/chart") ? pathname : `/playlists/${id}`;
  if (!isShared(playlist)) return null;

  const isMe = (m: Member) => m.user_id === me?.user_id;
  const whole = role === "owner" ? "Your shared ranking" : <><ProfileLink name={owner.username} />’s shared ranking</>;
  return (
    <RankingBanner
      person={chosen ?? owner}
      title={chosen ? isMe(chosen) ? "Your own ranking" : <><ProfileLink name={chosen.username} />’s own ranking</> : whole}
      detail={
        chosen
          ? chosen.nb_comparisons > 0 && `From ${isMe(chosen) ? "your" : "their"} ${plural(chosen.nb_comparisons, "duel")} here, without those of the others.`
          : "You rank it together: the ratings are the average of everyone’s."
      }
    >
      {members && (
        <nav aria-label="Whose ranking" className="-mx-3 flex max-w-[calc(100%+1.5rem)] gap-1 overflow-x-auto px-3 py-0.5">
          <Choice to={view} current={!chosen}>
            <span className="grid size-7 place-items-center"><UsersIcon className="size-4" aria-hidden /></span> Together
          </Choice>
          {members.map((m) => (
            <Choice
              key={m.user_id}
              to={`${view}?by=${m.user_id}`}
              current={m.user_id === chosen?.user_id}
              load={() => void client.prefetchQuery(memberTracksQuery(id, m.user_id))}
            >
              <Avatar person={m} className="size-7" /> {isMe(m) ? "You" : m.username}
            </Choice>
          ))}
        </nav>
      )}
    </RankingBanner>
  );
}

const ProfileLink = ({ name }: { name: string }) => <Link to={profilePath(name)} className="hover:underline">{name}</Link>;

function Choice({ to, current, load, children }: { to: string; current: boolean; load?: () => void; children: ReactNode }) {
  return (
    <Link
      to={to}
      replace
      preventScrollReset
      aria-current={current || undefined}
      {...(load && onIntent(load))}
      className="flex h-10 shrink-0 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-sm font-semibold transition-colors hover:bg-foreground/10 aria-[current=true]:bg-foreground aria-[current=true]:text-page"
    >
      {children}
    </Link>
  );
}
