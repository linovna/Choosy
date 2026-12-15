import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ClockIcon, LockIcon, PencilIcon, SearchIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { useDeferredValue, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useOutletContext, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Avatar, AvatarStack, profilePath } from "@/components/avatar";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { Cover, PreviewButton } from "@/components/media";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { HiddenSign } from "@/components/visibility";
import { api, type Agreement, type HiddenProfile, type Person, type Profile, type ProfilePlaylist, type Track } from "@/lib/api";
import { cn } from "@/lib/cn";
import { compact, exact, formatMonth, normalize, percent } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { profilePlaylistsQuery, profileQuery, useFriendsMutation } from "@/lib/queries";

/** Albums first, as everywhere (ADR-008). */
const KINDS = [
  { path: "albums", title: "Albums" },
  { path: "playlists", title: "Playlists" },
] as const;

export function ProfilePage() {
  const username = useParams().username ?? "";
  const { data: profile, error, refetch } = useQuery(profileQuery(username));
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;

  return (
    <>
      <title>{`${profile.user.username} · Music Rankings`}</title>
      <Header profile={profile} />
      {!profile.hidden && (
        <>
          <Tabs profile={profile} />
          <Outlet context={profile} />
        </>
      )}
    </>
  );
}

const useProfile = () => useOutletContext<Profile>();

function Tabs({ profile }: { profile: Profile }) {
  const home = profilePath(profile.user.username);
  // Not NavLink: it misses the names that are encoded in the address.
  const current = useLocation().pathname.split("/")[3] ?? "";
  const kinds = KINDS.map((k) => ({ ...k, count: profile[`nb_${k.path}`] })).filter((k) => k.count > 0);
  if (kinds.length === 0) return null;
  return (
    <nav aria-label="Profile" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Tab to={home} active={current === ""}>Overview</Tab>
      {kinds.map(({ path, title, count }) => (
        <Tab key={path} to={`${home}/${path}`} active={current === path}>
          {title} <span className="ml-1 tabular-nums opacity-60">{compact(count)}</span>
        </Tab>
      ))}
    </nav>
  );
}

function Tab({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      replace
      preventScrollReset
      className="shrink-0 rounded-full bg-card px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-page"
    >
      {children}
    </Link>
  );
}

export function ProfileOverview() {
  const profile = useProfile();
  return (
    <div className="flex flex-col gap-12">
      {profile.agreement && <AgreementPanel agreement={profile.agreement} name={profile.user.username} />}
      {profile.favourites.length > 0 && (
        <Section title="Favourites">
          <Row>
            {profile.favourites.map((track) => (
              <li key={track.track_id} className={ROW_ITEM}>
                <TrackCover track={track} />
              </li>
            ))}
          </Row>
        </Section>
      )}
      {KINDS.map(({ path, title }) => {
        const items = profile[path];
        return (
          items.length > 0 && (
            <Section key={path} title={title} seeAll={profile[`nb_${path}`] > items.length ? path : undefined}>
              <Row>
                {items.map((playlist) => (
                  <PlaylistCard key={playlist.playlist_id} playlist={playlist} className={ROW_ITEM} />
                ))}
              </Row>
            </Section>
          )
        );
      })}
    </div>
  );
}

type Sort = "duels" | "recent" | "title" | "artist";
const compare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
const SORTS: Record<Sort, { label: string; order: (a: ProfilePlaylist, b: ProfilePlaylist) => number }> = {
  duels: { label: "Most ranked", order: (a, b) => b.nb_comparisons - a.nb_comparisons },
  recent: { label: "Newest", order: (a, b) => b.created_at.localeCompare(a.created_at) },
  title: { label: "Title", order: (a, b) => compare(a.title, b.title) },
  artist: { label: "Artist", order: (a, b) => compare(a.artist ?? "", b.artist ?? "") || compare(a.title, b.title) },
};

/** Every album or every playlist. The search and the order are in the address, so that Back finds them again. */
export function ProfileList({ kind }: { kind: ProfilePlaylist["kind"] }) {
  const { user } = useProfile();
  const { data, error, refetch } = useQuery(profilePlaylistsQuery(user.username, kind));
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const needle = normalize(useDeferredValue(search));
  const sorts = (Object.keys(SORTS) as Sort[]).filter((s) => s !== "artist" || kind === "album");
  const [sort, setSort] = useState(sorts.find((s) => s === params.get("sort")) ?? "duels");
  const show = (q: string, order: Sort) => {
    setSearch(q);
    setSort(order);
    setParams({ ...(q && { q }), ...(order !== "duels" && { sort: order }) }, { replace: true, preventScrollReset: true });
  };

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <ListSkeleton />;
  const shown = data.filter((p) => normalize(`${p.title} ${p.artist ?? ""}`).includes(needle)).sort(SORTS[sort].order);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Search</span>
          <SearchIcon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => show(e.target.value, sort)}
            placeholder={kind === "album" ? "Search an album or an artist" : "Search a playlist"}
            className="h-10 w-full rounded-full bg-elevated pr-4 pl-10 text-sm placeholder:text-muted-foreground"
          />
        </label>
        <div role="group" aria-label="Order" className="flex gap-1">
          {sorts.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === sort}
              onClick={() => show(search, s)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-elevated aria-pressed:text-foreground"
            >
              {SORTS[s].label}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p className="py-12 text-center text-muted-foreground">{search ? `Nothing matches “${search}”.` : "Nothing here."}</p>}
      <ul className={LIST}>
        {shown.map((playlist) => (
          <PlaylistCard key={playlist.playlist_id} playlist={playlist} />
        ))}
      </ul>
    </>
  );
}

const LIST = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 xl:grid-cols-6";
const ROW_ITEM = "w-40 shrink-0 snap-start sm:w-auto";

/** Five side by side; on a phone, they scroll sideways. */
function Row({ children }: { children: ReactNode }) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-6 sm:px-0">{children}</ul>
  );
}

function Header({ profile }: { profile: Profile | HiddenProfile }) {
  const { user } = profile;
  return (
    <header className="flex items-center gap-5 pt-6 pb-8 sm:gap-8 sm:pb-12">
      <Avatar name={user.username} className="size-24 text-5xl sm:size-40 sm:text-7xl" />
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl leading-[1.05] wrap-break-word sm:text-5xl">{user.username}</h1>
        {profile.hidden ? (
          <p className="mt-2 text-muted-foreground">
            <LockIcon className="mr-1.5 inline size-4 align-[-0.125em]" aria-hidden />
            Private profile
          </p>
        ) : (
          <>
            <p className="mt-2 text-muted-foreground">Since {formatMonth(profile.member_since)}</p>
            <dl className="mt-3 flex gap-8 sm:mt-5">
              <Stat label="Duels" value={profile.nb_comparisons} />
              <Stat label="Friends" value={profile.nb_friends} />
            </dl>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-6">
          <FriendButton profile={profile} />
          {!profile.hidden && profile.mutual_friends.length > 0 && <MutualFriends people={profile.mutual_friends} />}
        </div>
      </div>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-display text-2xl font-extrabold tabular-nums" title={value > 999 ? exact(value) : undefined}>{compact(value)}</dd>
    </div>
  );
}

function FriendButton({ profile: { user, relation } }: { profile: Profile | HiddenProfile }) {
  const onError = (error: Error) => toast.error(error.message);
  const add = useFriendsMutation(api.addFriend);
  const accept = useFriendsMutation(api.acceptFriend);
  switch (relation) {
    case "self":
      return (
        <Link to="/settings" className={buttonVariants({ variant: "secondary" })}>
          <PencilIcon /> Edit
        </Link>
      );
    case "none":
      return (
        <Button busy={add.isPending} onClick={() => add.mutate(user.username, { onError })}>
          <UserPlusIcon /> Add friend
        </Button>
      );
    case "received":
      return (
        <Button busy={accept.isPending} onClick={() => accept.mutate(user.user_id, { onError })}>
          <CheckIcon /> Accept
        </Button>
      );
    default: {
      // Ending a friendship or taking a request back is on the friends page.
      const [Icon, label] = relation === "friends" ? [UsersIcon, "Friends"] : [ClockIcon, "Request sent"];
      return (
        <Link to="/friends" className={buttonVariants({ variant: "secondary" })}>
          <Icon /> {label}
        </Link>
      );
    }
  }
}

function MutualFriends({ people }: { people: Person[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 items-center gap-3 rounded-full py-1 pr-4 pl-1.5 text-sm text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
      >
        <AvatarStack people={people} /> {people.length} in common
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Friends in common">
        <ul className="max-h-80 space-y-3 overflow-y-auto">
          {people.map((p) => (
            <li key={p.user_id}>
              <Link to={profilePath(p.username)} onClick={() => setOpen(false)} className="flex items-center gap-3 font-medium hover:underline">
                <Avatar name={p.username} className="size-10" /> <span className="truncate">{p.username}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}

function AgreementPanel({ agreement, name }: { agreement: Agreement; name: string }) {
  const { share, both_love, disagreements } = agreement;
  return (
    <section aria-label="Agreement" className="flex flex-col gap-8 rounded-3xl bg-card p-6 sm:p-8 lg:flex-row lg:items-center lg:gap-12">
      <div className="text-center lg:w-52 lg:shrink-0 lg:text-left" title={`Pairs of songs you both put in the same order, out of ${agreement.nb_tracks} songs`}>
        <p className="font-display text-7xl font-extrabold text-primary-text tabular-nums">{percent(share)}</p>
        <p className="mt-1 text-muted-foreground">agreement with {name}</p>
      </div>
      <div className="grid min-w-0 flex-1 gap-8 sm:grid-cols-2">
        {both_love.length > 0 && (
          <Examples title="You both love">
            {both_love.map((track) => (
              <Example key={track.track_id} track={track} detail={track.artist} />
            ))}
          </Examples>
        )}
        {disagreements.length > 0 && (
          <Examples title="You disagree on">
            {disagreements.map(({ track, my_rank, their_rank }) => (
              <Example key={track.track_id} track={track} detail={`You #${my_rank}, ${name} #${their_rank}`} />
            ))}
          </Examples>
        )}
      </div>
    </section>
  );
}

function Examples({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-3 font-sans text-sm font-semibold tracking-normal">{title}</h3>
      <ul className="space-y-3">{children}</ul>
    </div>
  );
}

function Example({ track, detail }: { track: Track; detail: string }) {
  return (
    <li className="flex items-center gap-3">
      <Cover src={track.cover_url} className="size-12 shrink-0 rounded-lg" />
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium">{track.title}</p>
        <p className="truncate text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}

/** `seeAll`: where the whole list is, when this shows a part of it. */
function Section({ title, seeAll, children }: { title: string; seeAll?: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        {seeAll && (
          <Link to={seeAll} replace preventScrollReset aria-label={`See all ${seeAll}`} className="text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
            See all
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function TrackCover({ track }: { track: Track }) {
  return (
    <>
      <div className="relative">
        <Cover src={track.cover_url} className="w-full" />
        <PreviewButton trackId={track.track_id} title={track.title} className="absolute right-2 bottom-2" />
      </div>
      <p className="mt-3 truncate font-semibold" title={track.title}>
        {track.title}
      </p>
      <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
    </>
  );
}

function PlaylistCard({ playlist, className }: { playlist: ProfilePlaylist; className?: string }) {
  const { podium, placement_progress } = playlist;
  return (
    <li className={cn("group relative min-w-0", className)}>
      <div className="relative">
        <Cover
          src={playlist.picture_big ?? playlist.picture_med}
          className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
        />
        {podium.length > 0 && (
          <ol className="absolute bottom-2 left-2 flex -space-x-2" aria-label="Top 3">
            {podium.map((track, i) => (
              <li key={track.track_id} className="rounded-lg shadow-lg ring-2 ring-page" style={{ zIndex: podium.length - i }} title={`${i + 1}. ${track.title}`}>
                <Cover src={track.cover_url} className="size-9 rounded-lg" />
                <span className="sr-only">{track.title}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <Link
        to={`/playlists/${playlist.playlist_id}`}
        title={playlist.title}
        className="mt-3 block truncate font-semibold after:absolute after:inset-0 after:rounded-cover"
      >
        {playlist.title}
      </Link>
      <p className="truncate text-sm text-muted-foreground">
        {playlist.is_hidden && <HiddenSign iconOnly className="mr-0.5" />}
        {playlist.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
        {authorOf(playlist) ?? <Count n={playlist.nb_tracks} one="track" />}
        {placement_progress < 1 && `, ${percent(placement_progress)} ranked`}
      </p>
    </li>
  );
}

function ListSkeleton() {
  return (
    <div className={LIST} aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="aspect-square" />
      ))}
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex items-center gap-5 pt-6 sm:gap-8" aria-label="Loading">
      <Skeleton className="size-24 rounded-full sm:size-40" />
      <div className="w-full flex-1 space-y-4">
        <Skeleton className="h-12 w-1/2 rounded-2xl" />
        <Skeleton className="h-4 w-1/4 rounded-full" />
      </div>
    </div>
  );
}
