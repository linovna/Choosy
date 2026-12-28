import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ChevronRightIcon, LinkIcon, LockIcon, ShareIcon, UserCheckIcon, UserPlusIcon, XIcon } from "lucide-react";
import { memo, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import privateProfile from "@/assets/illustrations/private-profile.svg";
import { Avatar } from "@/components/avatar";
import { CompatibilityCard, CompatibilityPanel, FewSongs } from "@/components/comparison";
import { Count } from "@/components/count";
import { ErrorState, Skeleton } from "@/components/feedback";
import { Cover } from "@/components/cover";
import { EditableAvatar } from "@/components/edit-account";
import { Exchange } from "@/components/exchange";
import { GroupList } from "@/components/groups";
import { FinalInvitation } from "@/components/final-invitation";
import { PlayableCover } from "@/components/media";
import { NetworkLinks } from "@/components/networks";
import { PersonRow } from "@/components/person-row";
import { useRowPlace } from "@/components/places";
import { PlaylistCard } from "@/components/playlist-card";
import { ProfileMenu } from "@/components/profile-menu";
import { RecordShelf } from "@/components/ranking-badge";
import { SendButton } from "@/components/send-button";
import { SkinCase } from "@/components/skin-case";
import { StoryDialog } from "@/components/story-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { HiddenSign } from "@/components/visibility";
import { api, type HiddenProfile, type Person, type Profile, type ProfilePlaylist, type Track } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { hasShareMenu } from "@/lib/invites";
import { thumbnail } from "@choosy/shared/cover-size";
import { compact, exact, formatMonth, percent } from "@choosy/shared/format";
import { phrase, t } from "@choosy/shared/i18n";
import { authorOf } from "@choosy/shared/kinds";
import { profilePath } from "@choosy/shared/profile-path";
import { profileQuery, useFriendsMutation, useMe } from "@choosy/shared/queries";
import { favouritesStory } from "@choosy/shared/story";

/** Albums first, as everywhere (ADR-008). */
export const KINDS = [
  { path: "albums", kind: "album", title: phrase("Albums") },
  { path: "playlists", kind: "playlist", title: phrase("Playlists") },
] as const;

/** Beyond, a name is written smaller: it keeps to two lines. */
const LONG_NAME = 14;

/** The menu of someone else is beside the name: on its first line on a phone, after its last word elsewhere. */
function fitting(name: string, hasMenu: boolean) {
  const em = longestWord(name).toFixed(2);
  return { "--fit": `calc((100cqi - ${hasMenu ? 3 : 0}rem) / ${em})`, "--fit-phone": `calc((100cqi - ${hasMenu ? 2 : 0}rem) / ${em})` } as CSSProperties;
}

/** In em, about the width of the longest word of a name in the type of the titles, as measured: wide letters, capitals, the others. */
function longestWord(name: string) {
  const width = (word: string) => [...word].reduce((sum, c) => sum + (/[MWmw@]/.test(c) ? 0.95 : c !== c.toLowerCase() ? 0.64 : 0.53), 0);
  return Math.max(...name.split(" ").map(width));
}

/** In the `@container/profile` of the page: the compatibility is beside the person where there is room, and lower down elsewhere. */
export function ProfileHeader({ profile }: { profile: Profile | HiddenProfile }) {
  const { user, relation } = profile;
  const { data: me } = useMe();
  const compared = !profile.hidden && profile.compatibility !== null;
  const hasMenu = relation !== "self";
  return (
    <header
      className={cn(
        "relative flex items-center gap-8 pt-4 pb-8 sm:pt-12 sm:pb-6 lg:pt-8 @6xl/profile:gap-12",
        // The card is higher than the picture: that alone leaves room for the arrow of the page.
        compared && "lg:@4xl/profile:pt-0",
      )}
    >
      {/* On a phone, the picture and the name make one line, and what follows takes the whole width under them. */}
      <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-5 sm:flex sm:gap-8">
        {relation === "self" && me ? (
          <EditableAvatar user={me} className="size-24 sm:size-40" />
        ) : (
          <div className="relative shrink-0">
            <Avatar person={user} className="size-24 sm:size-40" />
            {relation === "friends" && <FriendSign />}
          </div>
        )}
        {/* Without anything to compare, the figures take the right of the screen. */}
        <div className={cn("contents sm:block sm:min-w-0 sm:flex-1", !compared && "xl:grid xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center xl:gap-x-12")}>
          <div className="@container/name min-w-0">
            {/* A word too long for the line is written smaller rather than cut, down to a size that is still a title. A phone may still cut it. */}
            <div
              className={cn(
                "relative font-display",
                user.username.length > LONG_NAME
                  ? "text-[length:clamp(var(--text-base),var(--fit-phone),var(--text-2xl))] sm:text-[length:clamp(var(--text-2xl),var(--fit),var(--text-4xl))]"
                  : "text-[length:clamp(var(--text-base),var(--fit-phone),var(--text-3xl))] sm:text-[length:clamp(var(--text-2xl),var(--fit),var(--text-5xl))]",
                // After the size, which would take its place.
                "leading-[1.05]",
              )}
              style={fitting(user.username, hasMenu)}
            >
              <h1 className="wrap-break-word sm:inline">
                {/* On a phone, the menu is level with the first line. */}
                {hasMenu && <span className="float-right h-[1lh] w-8 sm:hidden" aria-hidden />}
                {user.username}
              </h1>
              {/* In the type of the name, whose capitals it is centred on: `middle` alone is that of the small letters. Without a height, or it would push away what follows the name. */}
              {hasMenu && (
                <span className="max-sm:absolute max-sm:top-0 max-sm:right-0 max-sm:flex max-sm:h-[1lh] max-sm:items-center sm:relative sm:top-[calc((1ex_-_1cap)/2)] sm:ml-2 sm:inline-flex sm:h-0 sm:items-center sm:align-middle">
                  <ProfileMenu key={user.username} person={user} isFriend={relation === "friends"} />
                </span>
              )}
            </div>
            {!profile.hidden && <p className="mt-1 text-muted-foreground max-sm:text-sm">{t("On Choosy since {month}", { month: formatMonth(profile.member_since) })}</p>}
            {!profile.hidden && <RecordShelf records={profile.records} found={profile.skins} toCollection={relation === "self"} className="mt-2 sm:mt-3" />}
          </div>
          {!profile.hidden && (
            <div className={cn("col-span-2 flex gap-2 sm:mt-5 sm:gap-8", !compared && "xl:col-span-1 xl:mt-0 xl:gap-12")}>
              <dl className="contents">
                <Stat label={t("Duels")} value={profile.nb_comparisons} />
                <Stat label={t("Friends")} value={profile.nb_friends} />
              </dl>
              {profile.mutual_friends.length > 0 && <MutualFriends people={profile.mutual_friends} />}
            </div>
          )}
          {!profile.hidden && <NetworkLinks socials={profile.socials} name={user.username} className="col-span-2 sm:mt-4" />}
          <div className="col-span-2 flex empty:hidden max-sm:[&>[data-slot=button]]:flex-1 sm:mt-5">
            <FriendButton profile={profile} />
            {relation === "self" && (
              <SendButton
                variant="secondary"
                icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />}
                copied={t("Link copied")}
                message={{ text: t("My music on Choosy:"), url: window.location.origin + profilePath(user) }}
              >
                {t("Send my page")}
              </SendButton>
            )}
          </div>
        </div>
      </div>
      {!profile.hidden && profile.compatibility && <CompatibilityCard compatibility={profile.compatibility} person={user} />}
    </header>
  );
}

/** On the picture, where one's own has the pencil. In colour and not a button: it says something, it does nothing. */
function FriendSign() {
  return (
    <span
      role="img"
      aria-label={t("Your friend")}
      data-tip={t("Your friend")}
      className="absolute right-0 bottom-0 grid size-[28%] min-h-7 min-w-7 place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-page"
    >
      <UserCheckIcon className="size-1/2" aria-hidden />
    </span>
  );
}

/**
 * A glance at someone without leaving the page: what we share, what they love most, and what to do next. A press anywhere opens the
 * profile; the keyboard has the link of the name. `songs`: with room for those that bring us together or apart.
 */
export function PocketProfile({ code, songs = false, className }: { code: string; songs?: boolean; className?: string }) {
  const { data: profile, error, refetch } = useQuery(profileQuery(code));
  const navigate = useNavigate();
  if (error && !profile)
    return (
      <div className={className}>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    );
  if (!profile)
    return (
      <div className={cn("flex items-center gap-4", className)} aria-label={t("Loading")}>
        <Skeleton className="size-16 rounded-full" />
        <Skeleton className="h-6 w-1/2 rounded-full" />
      </div>
    );
  const { user } = profile;
  const open = ({ target, currentTarget }: MouseEvent) => {
    // What can be pressed keeps its own use, and so does a dialog opened from here, which is elsewhere in the page.
    if (!(target instanceof Element) || !currentTarget.contains(target) || target.closest("a, button")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    void navigate(profilePath(user));
  };
  return (
    <div onClick={open} className={cn("group/preview flex cursor-pointer flex-col gap-5", className)}>
      <div className="flex items-center gap-4 pr-8">
        <Avatar person={user} className="size-16" />
        <div className="min-w-0">
          <h3 className="text-xl leading-tight wrap-break-word">
            <Link to={profilePath(user)} data-tip={t("See profile")} className="rounded-md">
              {user.username}
              <ChevronRightIcon className="ml-1 inline size-5 text-muted-foreground transition group-hover/preview:translate-x-1 group-hover/preview:text-foreground" aria-hidden />
            </Link>
          </h3>
          {profile.hidden ? (
            <PrivateSign />
          ) : (
            profile.compatibility && (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("<b>{share}</b> compatible", {
                  share: percent(profile.compatibility.score),
                  b: (words) => <span className="font-display text-lg font-extrabold text-primary-text tabular-nums">{words}</span>,
                })}
              </p>
            )
          )}
        </div>
      </div>
      {!profile.hidden && profile.favourites.length > 0 && (
        <ul aria-label={t("Favourites")} className="grid grid-cols-4 gap-2">
          {profile.favourites.slice(0, 4).map((track) => (
            <li key={track.track_id} data-tip={`${track.title}, ${track.artist}`}>
              <PlayableCover track={track} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex empty:hidden">
        <FriendButton profile={profile} />
      </div>
      {songs && !profile.hidden && profile.compatibility && <FewSongs compatibility={profile.compatibility} name={user.username} />}
    </div>
  );
}

/** In place of all that an open profile shows, in the middle of what is left of the screen. */
export function ClosedProfile({ person }: { person: Person }) {
  return (
    <div className="flex min-h-[calc(100dvh-24rem)] flex-col items-center justify-center py-8 text-center">
      <img src={privateProfile} alt="" width={240} height={240} className="size-44 sm:size-60" />
      <h2 className="mt-6 text-2xl sm:text-3xl">{t("Private profile")}</h2>
      <p className="mt-2 max-w-md text-balance wrap-break-word text-muted-foreground">{t("{name} chooses who sees their rankings.", { name: person.username })}</p>
    </div>
  );
}

function PrivateSign() {
  return (
    <p className="mt-2 text-muted-foreground">
      <LockIcon className="mr-1.5 inline size-4 align-[-0.125em]" aria-hidden />
      {t("Private profile")}
    </p>
  );
}

/** On a phone, each figure has its box, and they share the width. */
const FIGURE = "max-sm:flex-1 max-sm:items-center max-sm:rounded-2xl max-sm:bg-card max-sm:py-3";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className={cn("flex flex-col-reverse", FIGURE)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-display text-2xl font-extrabold tabular-nums" data-tip={value > 999 ? exact(value) : undefined}>{compact(value)}</dd>
    </div>
  );
}

/** What is left to do to be friends. */
function FriendButton({ profile: { user, relation } }: { profile: Profile | HiddenProfile }) {
  const onError = (error: Error) => toast.error(error.message);
  const add = useFriendsMutation(api.addFriend);
  const accept = useFriendsMutation(api.acceptFriend);
  const cancel = useFriendsMutation(api.removeFriend);
  switch (relation) {
    case "self":
    case "friends":
      return null;
    case "none":
      return (
        <Button busy={add.isPending} onClick={() => add.mutate(user.code, { onError })}>
          <UserPlusIcon /> {t("Add friend")}
        </Button>
      );
    case "received":
      return (
        <Button busy={accept.isPending} onClick={() => accept.mutate(user.user_id, { onError })}>
          <CheckIcon /> {t("Accept")}
        </Button>
      );
    case "sent":
      return (
        <Button variant="secondary" busy={cancel.isPending} onClick={() => cancel.mutate(user.user_id, { onError })}>
          <XIcon /> {t("Cancel request")}
        </Button>
      );
  }
}

/** One more figure, with faces instead of a number: level with the others, and as wide. */
function MutualFriends({ people }: { people: Person[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn("group flex flex-col items-start rounded-lg text-sm whitespace-nowrap transition-colors max-sm:hover:bg-elevated", FIGURE)}
      >
        <span className="flex h-8 items-center -space-x-2" aria-hidden>
          {people.slice(0, 3).map((p) => (
            <Avatar key={p.user_id} person={p} className="size-7 ring-2 ring-card sm:ring-page" />
          ))}
        </span>
        <span className="text-muted-foreground transition-colors group-hover:text-foreground">{t("{n} in common", { n: people.length })}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={t("Friends in common")}>
        <ul className="-mx-3 max-h-80 overflow-y-auto px-3">
          {people.map((p) => (
            <PersonRow key={p.user_id} person={p} onOpen={() => setOpen(false)} />
          ))}
        </ul>
      </Dialog>
    </>
  );
}

/** One's own always shows, to make one want more; that of someone else, once there is something in it. */
export const hasCollection = ({ relation, skins, records }: Profile) => relation === "self" || skins.length > 0 || Object.values(records).some((n) => n > 0);

export const SECTION_LINK = "text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground";

/** `seeAll`: where the whole list is, when this shows a part of it. It is a tab of this page, which Back does not go through. */
function Section({ title, seeAll, action, children }: { title: string; seeAll?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        {action}
        {seeAll && (
          <Link to={seeAll} replace preventScrollReset aria-label={t("See all {title}", { title: title.toLowerCase() })} className={SECTION_LINK}>
            {t("See all")}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** `place`: in the final of this person. */
function TrackCover({ track, place }: { track: Track; place?: number }) {
  return (
    <>
      <PlayableCover track={track} />
      <p className="mt-3 truncate font-semibold" data-tip={track.title}>
        {place && <span className={cn("mr-2 font-display font-extrabold", place === 1 && "text-primary-text")}>{place}</span>}
        {track.title}
      </p>
      <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
    </>
  );
}

/** What an open profile shows first: the best of everything. */
export function ProfileSections({ profile }: { profile: Profile }) {
  const [making, setMaking] = useState(false);
  return (
    <div className="@container flex flex-col gap-12">
      {profile.relation === "self" && profile.favourites.length > 0 && (
        <StoryDialog open={making} onOpenChange={setMaking} url={window.location.origin} stories={[favouritesStory({ tracks: profile.favourites })]} />
      )}
      <CompatibilityPanel profile={profile} />
      {profile.relation !== "self" && <Exchange profile={profile} />}
      {profile.relation === "self" && <FinalInvitation from={profilePath(profile.user)} explain />}
      {profile.favourites.length > 0 && (
        <Section
          title={t("Favourites")}
          action={
            profile.relation === "self" && (
              <div className="flex gap-5">
                {profile.favourites_are_chosen && (
                  <Link to="/final" state={{ from: profilePath(profile.user) }} className={SECTION_LINK}>
                    {t("Your final")}
                  </Link>
                )}
                <button type="button" onClick={() => setMaking(true)} className={SECTION_LINK}>
                  {t("Make a story")}
                </button>
              </div>
            )
          }
        >
          <Row name="favourites">
            {profile.favourites.map((track, i) => (
              <li key={track.track_id} className={ROW_ITEM}>
                <TrackCover track={track} place={profile.favourites_are_chosen ? i + 1 : undefined} />
              </li>
            ))}
          </Row>
        </Section>
      )}
      {hasCollection(profile) && (
        <Section
          title={t("Collection")}
          seeAll={`${profilePath(profile.user)}/collection`}
        >
          <SkinCase profile={profile} />
        </Section>
      )}
      {profile.groups.length > 0 && (
        <Section title={t("Groups")}>
          <GroupList label={t("Groups")} groups={profile.groups} />
        </Section>
      )}
      {KINDS.map(({ path, title }) => {
        const items = profile[path];
        return (
          items.length > 0 && (
            <Section key={path} title={t(title)} seeAll={profile[`nb_${path}`] > items.length ? `${profilePath(profile.user)}/${path}` : undefined}>
              <Row name={path}>
                {items.map((playlist) => (
                  <ProfileCard key={playlist.playlist_id} playlist={playlist} isMine={profile.relation === "self"} className={ROW_ITEM} />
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
function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ul ref={useRowPlace(name)} className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 @xl:mx-0 @xl:grid @xl:grid-cols-5 @xl:gap-6 @xl:px-0">{children}</ul>
  );
}

/** Not drawn again at each letter of a search. `isMine`: on one's own profile, from which one ranks. */
export const ProfileCard = memo(function ProfileCard({ playlist, isMine, className }: { playlist: ProfilePlaylist; isMine: boolean; className?: string }) {
  const { podium } = playlist;
  return (
    <PlaylistCard
      playlist={playlist}
      canRank={isMine}
      className={className}
      detail={
        <>
          {playlist.is_hidden && <HiddenSign iconOnly className="mr-0.5" />}
          {authorOf(playlist) ?? <Count n={playlist.nb_tracks} one="track" />}
        </>
      }
      overlay={
        podium.length > 0 && (
          <ol className="pointer-events-none absolute bottom-2 left-2 flex -space-x-2" aria-label={t("Top 3")}>
            {podium.map((track, i) => (
              <li key={track.track_id} className="rounded-lg shadow-lg ring-2 ring-page" style={{ zIndex: podium.length - i }} data-tip={`${i + 1}. ${track.title}`}>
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
    <div className="flex items-center gap-5 pt-4 sm:gap-8 sm:pt-6" aria-label={t("Loading")}>
      <Skeleton className="size-24 rounded-full sm:size-40" />
      <div className="w-full flex-1 space-y-4">
        <Skeleton className="h-12 w-1/2 rounded-2xl" />
        <Skeleton className="h-4 w-1/4 rounded-full" />
      </div>
    </div>
  );
}
