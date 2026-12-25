import { useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Avatar } from "@/components/avatar";
import { Below, Compared, CompareLink, TOGETHER, useRival, useTogether } from "@/components/compare";
import { Count } from "@/components/count";
import { Dialog } from "@/components/ui/dialog";
import { RankingBanner } from "@/components/whose-ranking";
import type { Member, Person, Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { onIntent } from "@/lib/intent";
import { profilePath } from "@/lib/profile-path";
import { memberTracksQuery, tracksQuery, useMe } from "@choosy/shared/queries";
import { useWideScreen } from "@/lib/wide-screen";

const isShared = ({ role, nb_members }: Playlist) => role !== "viewer" && nb_members > 0;

/** More than this, and their names no longer fit on the line of the banner. */
const MOST_NAMES = 4;
const FACES = 3;

/** Says whose shared ranking this is and who makes it, and shows what each of them thinks. */
export function SharedRanking({ playlist }: { playlist: Playlist }) {
  const { owner, role, nb_members } = playlist;
  const { data: me } = useMe();
  const { members, chosen } = useTogether(playlist);
  const { rival } = useRival(playlist);
  const { pathname } = useLocation();
  const wide = useWideScreen();
  if (!isShared(playlist)) return null;

  const isMe = chosen?.user_id === me?.user_id;
  const whole = role === "owner" ? "Your shared ranking" : <><ProfileLink person={owner} />’s shared ranking</>;
  const people = members?.length ?? nb_members + 1;
  const Choose = wide && people <= MOST_NAMES ? Names : Picker;

  const id = playlist.playlist_id;
  const list = `/playlists/${id}`;
  // Only the list and "Track by track" show the ranking of one person.
  const view = pathname.endsWith("/chart") ? pathname : list;
  const shownKey = chosen ? String(chosen.user_id) : TOGETHER;
  const address = (by: string, other?: string) => {
    const asked = [by !== TOGETHER && `by=${by}`, other && `with=${other}`].filter(Boolean).join("&");
    return `${other ? list : view}${asked && `?${asked}`}`;
  };
  const versions: Version[] = [
    { key: TOGETHER, name: "Together" },
    ...[...(members ?? [])].sort((a, b) => Number(b.user_id === me?.user_id) - Number(a.user_id === me?.user_id)).map((m) => ({ key: String(m.user_id), name: m.user_id === me?.user_id ? "You" : m.username, person: m })),
  ];
  // Without any duel, there is nothing to compare with.
  const others = versions.filter((v) => v.key !== shownKey && v.person?.nb_comparisons !== 0);
  const canCompare = playlist.nb_comparisons > 0 && chosen?.nb_comparisons !== 0 && others.length > 0;
  // Me first, or everyone when it is my ranking that is shown.
  const compare = canCompare && !rival && (
    <CompareLink to={address(shownKey, (others.find((v) => v.person?.user_id === me?.user_id) ?? others[0]!).key)}>Compare</CompareLink>
  );
  return (
    <RankingBanner
      person={chosen ?? owner}
      title={chosen ? isMe ? "Your own ranking" : <><ProfileLink person={chosen} />’s own ranking</> : whole}
      detail={
        chosen
          ? `From ${isMe ? "your" : "their"} ${plural(chosen.nb_comparisons, "duel")} only`
          : `Average of ${people} people`
      }
      below={
        rival ? (
          <Compared to={address(shownKey)}>
            <Choose playlistId={id} label="Compared with" button="Choose what to compare with" isNamed versions={others} shown={rival.key} to={(key) => address(shownKey, key)} />
          </Compared>
        ) : (
          !wide && compare && <Below>{compare}</Below>
        )
      }
    >
      {members && (
        <div className="flex shrink-0 items-center gap-2">
          {/* Choosing the one it was compared with turns the comparison around. */}
          <Choose playlistId={id} label="Whose ranking" button="Choose whose ranking to see" versions={versions} shown={shownKey} to={(key) => address(key, rival && (key === rival.key ? shownKey : rival.key))} />
          {wide && compare}
        </div>
      )}
    </RankingBanner>
  );
}

/** The ranking of all of them, or that of one person. */
interface Version {
  key: string;
  name: string;
  person?: Member;
}

interface ChooseProps {
  playlistId: number;
  label: string;
  /** What the button says, where the choice is behind one. */
  button: string;
  /** The button names the choice, instead of showing a few faces. */
  isNamed?: boolean;
  versions: Version[];
  shown: string;
  to: (key: string) => string;
}

/** A few people, on a large screen: all at hand. */
function Names(props: ChooseProps) {
  return (
    <nav aria-label={props.label} className="flex shrink-0 gap-1">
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
  const { versions, isNamed } = props;
  const people = versions.flatMap((v) => v.person ?? []);
  const shown = isNamed && versions.find((v) => v.key === props.shown);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={props.button}
        className="flex h-11 min-w-0 items-center gap-1 rounded-full bg-foreground/15 px-2 transition-colors hover:bg-foreground/25"
      >
        {shown ? (
          <span className="flex min-w-0 items-center gap-2">
            <Face version={shown} className="size-7" />
            <span className="truncate">{shown.name}</span>
          </span>
        ) : (
          <>
            <span className="flex max-[22rem]:hidden">
              {people.slice(0, FACES).map((m, i) => (
                <Avatar key={m.user_id} person={m} className={cn("size-7", i > 0 && "-ml-2", i === FACES - 1 && "max-sm:hidden")} />
              ))}
            </span>
            <UsersIcon className="size-4 min-[22rem]:hidden" aria-hidden />
          </>
        )}
        <ChevronDownIcon className="size-4 shrink-0" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={props.label} description="You rank it together: there is the average, and what each person thinks.">
        <nav aria-label={props.label} className="-mx-3 flex max-h-[min(24rem,55dvh)] flex-col overflow-y-auto px-0">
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

const Face = ({ version: { person }, className }: { version: Version; className?: string }) => (
  <span data-face className={cn("grid shrink-0 place-items-center", className)}>
    {person ? <Avatar person={person} className="size-full" /> : <UsersIcon className="size-1/2" aria-hidden />}
  </span>
);

/** The average, then each person: me first. */
function Choices({ playlistId, versions, shown, to, className, onChoose }: ChooseProps & { className: string; onChoose?: () => void }) {
  const client = useQueryClient();
  return versions.map((version) => {
    const { key, name, person } = version;
    return (
      <Link
        key={key}
        to={to(key)}
        aria-current={key === shown || undefined}
        replace
        preventScrollReset
        onClick={onChoose}
        className={className}
        {...onIntent(() => void (person ? client.prefetchQuery(memberTracksQuery(playlistId, person.user_id)) : client.prefetchQuery(tracksQuery(playlistId))))}
      >
        <Face version={version} />
        <span className="min-w-0">
          <span data-name className="block truncate">{name}</span>
          {person && (
            <span data-detail className="block text-sm font-normal text-muted-foreground">
              <Count n={person.nb_comparisons} one="duel" />
            </span>
          )}
        </span>
      </Link>
    );
  });
}

const ProfileLink = ({ person }: { person: Person }) => <Link to={profilePath(person)} className="hover:underline">{person.username}</Link>;
