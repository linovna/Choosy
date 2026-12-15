import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ClockIcon, LockIcon, PencilIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { Avatar, AvatarStack, profilePath } from "@/components/avatar";
import { ErrorState, Skeleton } from "@/components/feedback";
import { Cover, PreviewButton } from "@/components/media";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { VisibilitySign } from "@/components/visibility";
import { api, type Agreement, type HiddenProfile, type Person, type Profile, type ProfilePlaylist, type Track } from "@/lib/api";
import { formatMonth, percent } from "@/lib/format";
import { profileQuery, useFriendsMutation } from "@/lib/queries";
import { PODIUM_FROM } from "@/lib/ranking";

export function ProfilePage() {
  const username = useParams().username ?? "";
  const { data: profile, error, refetch } = useQuery(profileQuery(username));
  if (error && !profile) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!profile) return <ProfileSkeleton />;

  return (
    <>
      <title>{`${profile.user.username} · Music Rankings`}</title>
      <Header profile={profile} />
      {!profile.hidden && <Sections profile={profile} />}
    </>
  );
}

function Sections({ profile }: { profile: Profile }) {
  const isMine = profile.relation === "self";
  return (
    <div className="flex flex-col gap-12">
      {profile.agreement && <AgreementPanel agreement={profile.agreement} name={profile.user.username} />}
      {profile.favourites.length > 0 && (
        <Section title="Favourites">
          <ol className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-6 sm:px-0">
            {profile.favourites.map((track) => (
              <li key={track.track_id} className="w-40 min-w-0 shrink-0 snap-start sm:w-auto">
                <TrackCover track={track} />
              </li>
            ))}
          </ol>
        </Section>
      )}
      <PlaylistGrid title="Albums" playlists={profile.playlists.filter((p) => p.kind === "album")} isMine={isMine} />
      <PlaylistGrid title="Playlists" playlists={profile.playlists.filter((p) => p.kind === "playlist")} isMine={isMine} />
    </div>
  );
}

function Header({ profile }: { profile: Profile | HiddenProfile }) {
  const { user } = profile;
  return (
    <header className="flex flex-col items-center gap-6 pt-6 pb-12 text-center sm:flex-row sm:gap-8 sm:text-left">
      <Avatar name={user.username} className="size-32 text-6xl sm:size-40 sm:text-7xl" />
      <div className="min-w-0 flex-1">
        <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl">{user.username}</h1>
        {profile.hidden ? (
          <p className="mt-2 text-muted-foreground">
            <LockIcon className="mr-1.5 inline size-4 align-[-0.125em]" aria-hidden />
            Private profile
          </p>
        ) : (
          <>
            <p className="mt-2 text-muted-foreground">Since {formatMonth(profile.member_since)}</p>
            <dl className="mt-5 flex justify-center gap-8 sm:justify-start">
              <Stat label="Duels" value={profile.nb_comparisons} />
              <Stat label="Ranked" value={profile.nb_playlists} />
              <Stat label="Friends" value={profile.nb_friends} />
            </dl>
          </>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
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
      <dd className="font-display text-2xl font-extrabold tabular-nums">{value.toLocaleString("en")}</dd>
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-5 text-2xl">{title}</h2>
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

function PlaylistGrid({ title, playlists, isMine }: { title: string; playlists: ProfilePlaylist[]; isMine: boolean }) {
  if (playlists.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4">
        {playlists.map((playlist) => (
          <PlaylistCard key={playlist.playlist_id} playlist={playlist} isMine={isMine} />
        ))}
      </ul>
    </Section>
  );
}

function PlaylistCard({ playlist, isMine }: { playlist: ProfilePlaylist; isMine: boolean }) {
  // The tracks of an album all have the same cover.
  const podium = playlist.kind === "playlist" && playlist.placement_progress >= PODIUM_FROM ? playlist.podium : [];
  return (
    <li className="group relative min-w-0">
      <Cover
        src={playlist.picture_big ?? playlist.picture_med}
        className="w-full transition duration-300 ease-out-soft group-hover:brightness-75"
      />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Link to={`/playlists/${playlist.playlist_id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-cover">
            {playlist.title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {playlist.nb_members > 0 && <UsersIcon className="mr-1.5 inline size-3.5 align-[-0.125em]" aria-label="Shared" />}
            {playlist.artist && `${playlist.artist}, `}
            {percent(playlist.placement_progress)} ranked
            {isMine && <VisibilitySign visibility={playlist.visibility} iconOnly className="ml-2" />}
          </p>
        </div>
        {podium.length > 0 && (
          <ol className="flex shrink-0 -space-x-3" aria-label="Top 3">
            {podium.map((track, i) => (
              <li key={track.track_id} className="rounded-lg ring-2 ring-page" style={{ zIndex: podium.length - i }} title={`${i + 1}. ${track.title}`}>
                <Cover src={track.cover_url} className="size-10 rounded-lg" />
                <span className="sr-only">{track.title}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </li>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col items-center gap-8 pt-6 sm:flex-row" aria-label="Loading">
      <Skeleton className="size-32 rounded-full sm:size-40" />
      <div className="w-full flex-1 space-y-4">
        <Skeleton className="h-12 w-1/2 rounded-2xl" />
        <Skeleton className="h-4 w-1/4 rounded-full" />
      </div>
    </div>
  );
}
