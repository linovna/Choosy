import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, LinkIcon, ShareIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router";
import { AvatarStack } from "@/components/avatar";
import { ErrorState } from "@/components/feedback";
import { InviteFrame, LinkGone } from "@/components/invite-frame";
import { PersonRow } from "@/components/person-row";
import { SendButton } from "@/components/send-button";
import { StoryDialog } from "@/components/story-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, type Invite, type InviteGroup } from "@choosy/shared/api";
import { namesOf, percent, tn } from "@choosy/shared/format";
import { hasShareMenu, invitePath, inviteUrl } from "@/lib/invites";
import { t } from "@choosy/shared/i18n";
import { inviteComparisonQuery, inviteGroupQuery, inviteNewsQuery, inviteQuery, useIsSignedIn, useMe } from "@choosy/shared/queries";
import { groupStory } from "@choosy/shared/story";

/** Everyone who answered a link: who agrees with me, and what divides us. */
export function InviteGroupPage() {
  const token = useParams().token ?? "";
  const signedIn = useIsSignedIn();
  const client = useQueryClient();
  const invite = useQuery(inviteQuery(token));
  const mine = useQuery({ ...inviteComparisonQuery(token), enabled: signedIn });
  const group = useQuery({ ...inviteGroupQuery(token), enabled: signedIn });
  // Seen: the server no longer tells of them.
  const isSender = mine.data?.is_sender ?? false;
  const seenAt = group.dataUpdatedAt;
  useEffect(() => {
    if (isSender && seenAt) void client.invalidateQueries({ queryKey: inviteNewsQuery.queryKey });
  }, [client, isSender, seenAt]);

  const errors = [invite.error, mine.error, group.error].filter((e) => e !== null);
  // Not one of them yet: the invitation comes first.
  if (!signedIn || (invite.data && group.error instanceof ApiError && group.error.status === 404)) return <Navigate to={invitePath(token)} replace />;
  if (errors.some((e) => e instanceof ApiError && e.status === 404)) return <LinkGone />;
  if (errors[0]) return <InviteFrame><ErrorState error={errors[0]} onRetry={() => void Promise.all([invite.refetch(), mine.refetch(), group.refetch()])} /></InviteFrame>;
  if (!invite.data || !mine.data || !group.data) return <InviteFrame />;
  const playlistId = mine.data.playlist_id;
  if (group.data.people.length === 0) return <Navigate to={playlistId ? `/playlists/${playlistId}` : invitePath(token)} replace />;
  return (
    <InviteFrame cover={invite.data.picture_med}>
      <title>{t("{page} · Choosy", { page: t("Who agrees on {title}", { title: invite.data.title }) })}</title>
      <Group token={token} invite={invite.data} group={group.data} isSender={isSender} playlistId={playlistId} />
    </InviteFrame>
  );
}

interface GroupProps {
  token: string;
  invite: Invite;
  group: InviteGroup;
  isSender: boolean;
  playlistId: number | null;
}

function Group({ token, invite: { title, picture_big, picture_med }, group, isSender, playlistId }: GroupProps) {
  const { data: me } = useMe();
  const [making, setMaking] = useState(false);
  const { people, favourite, divides } = group;
  const [first] = people;
  // With me, the title says it already.
  const closest = group.closest?.people.some((p) => p.user_id === me?.user_id) ? null : group.closest;
  return (
    <div className="flex w-full max-w-xl animate-in flex-col items-center text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4">
      <AvatarStack people={[...(me ? [me] : []), ...people]} />
      <h1 className="mt-5 text-3xl leading-[1.1] wrap-break-word sm:text-5xl">
        {people.length === 1 ? t("You and {name}", { name: first!.username }) : t("{name} agrees with you most", { name: first!.username })}
      </h1>
      <p className="mt-3 text-balance text-muted-foreground">
        {tn(people.length + 1, "{n} person ranked {title}.", "{n} people ranked {title}.", { title })}
      </p>

      <div className="mt-7 flex w-full flex-wrap justify-center gap-3">
        <SendButton
          size="lg"
          className="max-sm:w-full"
          copied={t("Link copied")}
          icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />}
          message={{ text: isSender ? t("I ranked {title}. Would you agree?", { title }) : t("We ranked {title}. Would you agree?", { title }), url: inviteUrl(group.token) }}
        >
          {t("Ask more friends")}
        </SendButton>
        <Button variant="secondary" size="lg" className="max-sm:w-full" onClick={() => setMaking(true)}>
          <ImageIcon /> {t("Make a story")}
        </Button>
      </div>

      <ul aria-label={t("From the closest to you")} className="mt-8 w-full rounded-3xl bg-card px-6 py-3 text-left">
        {people.map((person) => (
          <PersonRow key={person.user_id} person={person} to={`${invitePath(token)}?with=${person.user_id}`} detail={person.is_sender ? t("Sent the link") : undefined}>
            <span className="pointer-events-none font-display text-2xl font-extrabold text-primary-text tabular-nums">{percent(person.compatibility)}</span>
          </PersonRow>
        ))}
      </ul>

      {(closest || favourite || divides) && (
        <dl className="mt-4 grid w-full gap-x-8 gap-y-5 rounded-3xl bg-card p-6 text-left sm:grid-cols-2">
          {closest && (
            <Fact label={t("The closest two")} className="sm:col-span-2">
              {namesOf(closest.people.map((p) => p.username))}, {percent(closest.compatibility)}
            </Fact>
          )}
          {favourite && <Fact label={t("Your favourite together")}>{favourite.title}</Fact>}
          {divides && <Fact label={t("What divides you")}>{divides.title}</Fact>}
        </dl>
      )}

      {playlistId && (
        <Link to={`/playlists/${playlistId}`} className={buttonVariants({ variant: "ghost", className: "mt-6" })}>
          {t("Your ranking")}
        </Link>
      )}
      <StoryDialog
        open={making}
        onOpenChange={setMaking}
        url={inviteUrl(group.token)}
        stories={[groupStory({ title, cover: picture_big ?? picture_med, people, divides: divides?.title ?? null })]}
      />
    </div>
  );
}

function Fact({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 inline-block font-semibold wrap-break-word first-letter:uppercase">{children}</dd>
    </div>
  );
}
