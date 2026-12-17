import { CheckIcon, LockIcon, PencilIcon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { memo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Avatar, AvatarStack, profilePath } from "@/components/avatar";
import { EditableAvatar } from "@/components/avatar-dialog";
import { Count } from "@/components/count";
import { Skeleton } from "@/components/feedback";
import { Cover } from "@/components/cover";
import { PlayableCover, TrackRow } from "@/components/media";
import { PersonRow } from "@/components/person-row";
import { PlaylistCard } from "@/components/playlist-card";
import { RecordShelf } from "@/components/ranking-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { HiddenSign } from "@/components/visibility";
import { api, type Agreement, type HiddenProfile, type Person, type Profile, type ProfilePlaylist, type Track } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { compact, exact, formatMonth, percent } from "@/lib/format";
import { authorOf } from "@/lib/kinds";
import { useFriendsMutation, useMe } from "@/lib/queries";

/** Albums first, as everywhere (ADR-008). */
export const KINDS = [
  { path: "albums", kind: "album", title: "Albums" },
  { path: "playlists", kind: "playlist", title: "Playlists" },
] as const;

/** `preview`: next to a list, the name and a button lead to the whole profile. */
export function ProfileHeader({ profile, preview = false }: { profile: Profile | HiddenProfile; preview?: boolean }) {
  const { user } = profile;
  const { data: me } = useMe();
  const Name = preview ? "h2" : "h1";
  return (
    <header className={cn("flex items-center gap-5 sm:gap-8", preview ? "pb-8" : "pt-6 pb-8 sm:pb-12")}>
      {profile.relation === "self" && me ? (
        <EditableAvatar user={me} className="size-24 sm:size-40" />
      ) : (
        <Avatar person={user} className={preview ? "size-28" : "size-24 sm:size-40"} />
      )}
      <div className="min-w-0 flex-1">
        <Name className={cn("text-3xl leading-[1.05] wrap-break-word", !preview && "sm:text-5xl")}>{user.username}</Name>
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
            <RecordShelf records={profile.records} className="mt-4 sm:mt-5" />
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-6">
          {/* In a preview, "Friends" would lead to the page one is on. */}
          {!(preview && profile.relation === "friends") && <FriendButton profile={profile} />}
          {preview && (
            <Link to={profilePath(user.username)} className={buttonVariants({ variant: "secondary" })}>
              See profile
            </Link>
          )}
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
  const cancel = useFriendsMutation(api.removeFriend);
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
    case "sent":
      return (
        <Button variant="secondary" busy={cancel.isPending} onClick={() => cancel.mutate(user.user_id, { onError })}>
          <XIcon /> Cancel request
        </Button>
      );
    case "friends":
      // Ending a friendship is on the friends page.
      return (
        <Link to="/friends" className={buttonVariants({ variant: "secondary" })}>
          <UsersIcon /> Friends
        </Link>
      );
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
        <ul className="max-h-80 overflow-y-auto">
          {people.map((p) => (
            <PersonRow key={p.user_id} person={p} onOpen={() => setOpen(false)} />
          ))}
        </ul>
      </Dialog>
    </>
  );
}

function AgreementPanel({ agreement, name }: { agreement: Agreement; name: string }) {
  const { share, both_love, disagreements } = agreement;
  return (
    <section aria-label="Agreement" className="flex flex-col gap-8 rounded-3xl bg-card p-6 sm:p-8 @2xl:flex-row @2xl:items-center @2xl:gap-12">
      <div className="text-center @2xl:w-52 @2xl:shrink-0 @2xl:text-left" title={`Pairs of songs you both put in the same order, out of ${agreement.nb_tracks} songs`}>
        <p className="font-display text-7xl font-extrabold text-primary-text tabular-nums">{percent(share)}</p>
        <p className="mt-1 text-muted-foreground">agreement with {name}</p>
      </div>
      <div className="grid min-w-0 flex-1 gap-8 sm:grid-cols-2">
        {both_love.length > 0 && (
          <Examples title="You both love">
            {both_love.map((track) => (
              <TrackRow key={track.track_id} track={track} detail={track.artist} />
            ))}
          </Examples>
        )}
        {disagreements.length > 0 && (
          <Examples title="You disagree on">
            {disagreements.map(({ track, my_rank, their_rank }) => (
              <TrackRow key={track.track_id} track={track} detail={`You #${my_rank}, ${name} #${their_rank}`} />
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

/** `seeAll`: where the whole list is, when this shows a part of it. `replace`: a tab of this page, which Back does not go through. */
function Section({ title, seeAll, replace, children }: { title: string; seeAll?: string; replace?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        {seeAll && (
          <Link to={seeAll} replace={replace} preventScrollReset={replace} aria-label={`See all ${title.toLowerCase()}`} className="text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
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
      <PlayableCover track={track} />
      <p className="mt-3 truncate font-semibold" title={track.title}>
        {track.title}
      </p>
      <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
    </>
  );
}

/** What an open profile shows first: the agreement, then the best of everything. */
export function ProfileSections({ profile, preview = false }: { profile: Profile; preview?: boolean }) {
  return (
    <div className="@container flex flex-col gap-12">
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
            <Section key={path} title={title} replace={!preview} seeAll={profile[`nb_${path}`] > items.length ? `${profilePath(profile.user.username)}/${path}` : undefined}>
              <Row>
                {items.map((playlist) => (
                  <ProfileCard key={playlist.playlist_id} playlist={playlist} className={ROW_ITEM} />
                ))}
              </Row>
            </Section>
          )
        );
      })}
    </div>
  );
}

const ROW_ITEM = "w-40 shrink-0 snap-start @xl:w-auto";

/** Five side by side; where there is no room, as on a phone, they scroll sideways. */
function Row({ children }: { children: ReactNode }) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 @xl:mx-0 @xl:grid @xl:grid-cols-5 @xl:gap-6 @xl:px-0">{children}</ul>
  );
}

/** Not drawn again at each letter of a search. */
export const ProfileCard = memo(function ProfileCard({ playlist, className }: { playlist: ProfilePlaylist; className?: string }) {
  const { podium } = playlist;
  return (
    <PlaylistCard
      playlist={playlist}
      className={className}
      detail={
        <>
          {playlist.is_hidden && <HiddenSign iconOnly className="mr-0.5" />}
          {authorOf(playlist) ?? <Count n={playlist.nb_tracks} one="track" />}
        </>
      }
      overlay={
        podium.length > 0 && (
          <ol className="absolute bottom-2 left-2 flex -space-x-2" aria-label="Top 3">
            {podium.map((track, i) => (
              <li key={track.track_id} className="rounded-lg shadow-lg ring-2 ring-page" style={{ zIndex: podium.length - i }} title={`${i + 1}. ${track.title}`}>
                <Cover src={thumbnail(track.cover_url)} className="size-9 rounded-lg" />
                <span className="sr-only">{track.title}</span>
              </li>
            ))}
          </ol>
        )
      }
    />
  );
});

export function ProfileSkeleton() {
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
