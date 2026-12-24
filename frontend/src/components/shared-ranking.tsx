import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Avatar } from "@/components/avatar";
import { Count } from "@/components/count";
import { Dialog } from "@/components/ui/dialog";
import { RankingBanner } from "@/components/whose-ranking";
import type { Member, Person, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { onIntent } from "@/lib/intent";
import { profilePath } from "@/lib/profile-path";
import { membersQuery, memberTracksQuery, useMe } from "@choosy/shared/queries";
import { useWideScreen } from "@/lib/wide-screen";

const isShared = ({ role, nb_members }: Playlist) => role !== "viewer" && nb_members > 0;

/** The people who rank it together, and the one whose own ranking is on the page: in the address, so that it can be left with Back. */
export function useTogether(playlist: Playlist) {
  const by = Number(useSearchParams()[0].get("by"));
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: isShared(playlist) });
  return { members, chosen: isShared(playlist) ? members?.find((m) => m.user_id === by) : undefined };
}

/** More than this, and their names no longer fit on the line of the banner. */
const MOST_NAMES = 4;
const FACES = 3;

/** Says whose shared ranking this is and who makes it, and shows what each of them thinks. */
export function SharedRanking({ playlist }: { playlist: Playlist }) {
  const { owner, role, nb_members } = playlist;
  const { data: me } = useMe();
  const { members, chosen } = useTogether(playlist);
  const wide = useWideScreen();
  if (!isShared(playlist)) return null;

  const isMe = chosen?.user_id === me?.user_id;
  const whole = role === "owner" ? "Your shared ranking" : <><ProfileLink person={owner} />’s shared ranking</>;
  const people = members?.length ?? nb_members + 1;
  const Choose = wide && people <= MOST_NAMES ? Names : Picker;
  return (
    <RankingBanner
      person={chosen ?? owner}
      title={chosen ? isMe ? "Your own ranking" : <><ProfileLink person={chosen} />’s own ranking</> : whole}
      detail={
        chosen
          ? `From ${isMe ? "your" : "their"} ${plural(chosen.nb_comparisons, "duel")} only`
          : `Average of ${people} people`
      }
    >
      {members && <Choose playlist={playlist} members={members} chosen={chosen} />}
    </RankingBanner>
  );
}

interface ChooseProps {
  playlist: Playlist;
  members: Member[];
  chosen: Member | undefined;
}

/** A few people, on a large screen: all at hand. */
function Names(props: ChooseProps) {
  return (
    <nav aria-label="Whose ranking" className="flex shrink-0 gap-1">
      <Choices
        {...props}
        className="flex h-10 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-sm font-semibold transition-colors hover:bg-foreground/10 aria-[current=true]:bg-foreground aria-[current=true]:text-page [&_[data-detail]]:hidden [&_[data-face]]:size-7 [&_[data-name]]:max-w-28"
      />
    </nav>
  );
}

/** Many people, or a small screen: one button, whatever their number, and the list behind it. */
function Picker(props: ChooseProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Choose whose ranking to see"
        className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-foreground/15 px-2 transition-colors hover:bg-foreground/25"
      >
        <span className="flex max-[22rem]:hidden">
          {props.members.slice(0, FACES).map((m, i) => (
            <Avatar key={m.user_id} person={m} className={cn("size-7", i > 0 && "-ml-2", i === FACES - 1 && "max-sm:hidden")} />
          ))}
        </span>
        <UsersIcon className="size-4 min-[22rem]:hidden" aria-hidden />
        <ChevronDownIcon className="size-4" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Whose ranking" description="You rank it together. See the average, or what each person thinks.">
        <nav aria-label="Whose ranking" className="-mx-3 flex max-h-[min(24rem,55dvh)] flex-col overflow-y-auto px-0">
          <Choices
            {...props}
            onChoose={() => setOpen(false)}
            className="flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2 font-medium transition-colors hover:bg-foreground/10 aria-[current=true]:bg-foreground/10 [&_[data-face]]:size-10"
          />
        </nav>
      </Dialog>
    </>
  );
}

/** The average, then each person: me first. */
function Choices({ playlist: { playlist_id: id }, members, chosen, className, onChoose }: ChooseProps & { className: string; onChoose?: () => void }) {
  const { data: me } = useMe();
  const client = useQueryClient();
  // Only these two views show the ranking of one person.
  const { pathname } = useLocation();
  const view = pathname.endsWith("/chart") ? pathname : `/playlists/${id}`;
  const isMe = (m: Member) => m.user_id === me?.user_id;
  const common = { replace: true, preventScrollReset: true, onClick: onChoose, className };
  return (
    <>
      <Link to={view} aria-current={!chosen || undefined} {...common}>
        <span data-face className="grid shrink-0 place-items-center">
          <UsersIcon className="size-1/2" aria-hidden />
        </span>
        Together
      </Link>
      {[...members.filter(isMe), ...members.filter((m) => !isMe(m))].map((m) => (
        <Link
          key={m.user_id}
          to={`${view}?by=${m.user_id}`}
          aria-current={m.user_id === chosen?.user_id || undefined}
          {...common}
          {...onIntent(() => void client.prefetchQuery(memberTracksQuery(id, m.user_id)))}
        >
          <span data-face className="shrink-0">
            <Avatar person={m} className="size-full" />
          </span>
          <span className="min-w-0">
            <span data-name className="block truncate">{isMe(m) ? "You" : m.username}</span>
            <span data-detail className="block text-sm font-normal text-muted-foreground">
              <Count n={m.nb_comparisons} one="duel" />
            </span>
          </span>
        </Link>
      ))}
    </>
  );
}

const ProfileLink = ({ person }: { person: Person }) => <Link to={profilePath(person)} className="hover:underline">{person.username}</Link>;
