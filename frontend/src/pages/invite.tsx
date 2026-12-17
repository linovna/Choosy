import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CopyIcon, LinkIcon, SendIcon, ShareIcon, UserPlusIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { SignInForm } from "@/components/account-form";
import { Avatar } from "@/components/avatar";
import { DuelIcon, Logo } from "@/components/brand";
import { Songs } from "@/components/comparison";
import { Cover } from "@/components/cover";
import { CreateAccountDialog } from "@/components/create-account-dialog";
import { EmptyState, ErrorState } from "@/components/feedback";
import { Halo } from "@/components/halo";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { SendButton } from "@/components/send-button";
import { ShareDialog } from "@/components/share-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tips } from "@/components/ui/tips";
import { api, ApiError, session, type Compatibility, type Invite, type InviteComparison } from "@/lib/api";
import { prediction, verdict } from "@/lib/compatibility";
import { thumbnail } from "@/lib/cover-size";
import { percent } from "@/lib/format";
import { hasShareMenu, inviteUrl, pendingInvite } from "@/lib/invites";
import { loadApp, preloadDuel } from "@/lib/load-app";
import { inviteComparisonQuery, inviteQuery, useIsSignedIn, useMe, usePlaylist } from "@/lib/queries";

/** Where a link sent by someone leads: their invitation, then how much we agree. */
export function InvitePage() {
  const token = useParams().token ?? "";
  const signedIn = useIsSignedIn();
  const invite = useQuery(inviteQuery(token));
  const comparison = useQuery({ ...inviteComparisonQuery(token), enabled: signedIn });
  // The duel is nearly always next.
  useEffect(() => {
    const timer = setTimeout(preloadDuel, 500);
    return () => clearTimeout(timer);
  }, []);

  const error = invite.error ?? (signedIn ? comparison.error : null);
  if (error instanceof ApiError && error.status === 404)
    return (
      <Page>
        <EmptyState icon={<LinkIcon />} title="This link leads nowhere" action={<Link to="/" className={buttonVariants()}>Discover Choosy</Link>}>
          The ranking it was about is gone.
        </EmptyState>
      </Page>
    );
  if (error) return <Page><ErrorState error={error} onRetry={() => void Promise.all([invite.refetch(), signedIn && comparison.refetch()])} /></Page>;
  if (!invite.data || (signedIn && !comparison.data)) return <Page />;
  const mine = signedIn ? comparison.data : undefined;
  if (mine?.is_sender && mine.playlist_id) return <Navigate to={`/playlists/${mine.playlist_id}`} replace />;

  const { sender, title } = invite.data;
  return (
    <Page cover={invite.data.picture_med}>
      <title>{`${sender.username} ranked ${title} · Choosy`}</title>
      {mine?.compatibility && mine.playlist_id ? (
        <Result token={token} invite={invite.data} comparison={mine} compatibility={mine.compatibility} playlistId={mine.playlist_id} />
      ) : (
        <Invitation token={token} invite={invite.data} comparison={mine} />
      )}
    </Page>
  );
}

function Page({ cover, children }: { cover?: string | null; children?: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Tips />
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={thumbnail(cover ?? null)} opacity={0.35} className="scale-150 saturate-150" />
      </div>
      <header className="px-5 pt-5 sm:px-8 sm:pt-8">
        <Link to="/" className="inline-block">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}

function Invitation({ token, invite, comparison }: { token: string; invite: Invite; comparison?: InviteComparison }) {
  const { sender, title } = invite;
  const navigate = useNavigate();
  const signedIn = useIsSignedIn();
  const [signingIn, setSigningIn] = useState(false);
  const [draft, setDraft] = useState({ email: "", password: "" });
  const pending = comparison?.playlist_id ? pendingInvite.of(comparison.playlist_id) === token : false;
  const waits = comparison?.waiting_for === "sender";
  const myId = comparison?.playlist_id;
  // Nothing more to wait for at the next pause: only the sender can change it.
  useEffect(() => {
    if (waits && myId) pendingInvite.forget(myId);
  }, [waits, myId]);

  const start = useMutation({
    mutationFn: async () => {
      void loadApp().catch(() => {});
      if (signedIn) return api.startInvite(token);
      const started = await api.startInviteAsGuest(token);
      pendingInvite.remember(started.playlist_id, token);
      session.set(started.access_token);
      return started;
    },
    onSuccess: ({ playlist_id }) => {
      if (!waits) pendingInvite.remember(playlist_id, token);
      // "goOn": after a pause that was too early to compare, the next duel must not be that pause again.
      void navigate(`/playlists/${playlist_id}/duel`, { state: { from: `/i/${token}`, goOn: pending }, viewTransition: true });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex w-full max-w-md animate-in flex-col items-center gap-6 text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4 lg:max-w-4xl lg:flex-row lg:gap-16 lg:text-left">
      <CoverWithEyes src={invite.picture_big ?? invite.picture_med} />
      <div className="flex w-full min-w-0 flex-col items-center lg:flex-1 lg:items-start">
      <p className="flex max-w-full items-center gap-2 font-semibold">
        <Avatar person={sender} className="size-8" />
        <span className="truncate">{sender.username}</span>
      </p>
      <h1 className="mt-3 text-3xl leading-[1.1] wrap-break-word sm:text-5xl">
        {waits ? `${sender.username} is ranking it again` : pending ? "A few more duels" : `I ranked ${title}. Would you agree?`}
      </h1>
      <p className="mt-4 text-balance text-muted-foreground">
        {waits
          ? "Come back to this link once they are done, to see how much you agree."
          : pending
            ? `Then you see how much you agree with ${sender.username}.`
            : "Pick your favourites two songs at a time, then see how much you agree."}
      </p>
      {signingIn && !signedIn ? (
        <section aria-label="Sign in" className="mt-8 w-full text-left">
          <SignInForm
            draft={draft}
            onDraftChange={setDraft}
            onLeave={() => setSigningIn(false)}
            buttons={({ label, busy, back }) => (
              <div className="mt-5 flex flex-col gap-2">
                <Button type="submit" size="lg" busy={busy}>{label}</Button>
                <Button variant="ghost" onClick={back ?? undefined} disabled={busy}>Back</Button>
              </div>
            )}
          />
        </section>
      ) : (
        <div className="mt-8 flex w-full flex-col gap-2">
          <Button size="lg" busy={start.isPending} onClick={() => start.mutate()}>
            {!start.isPending && <DuelIcon className="size-7" />} {pending || waits ? "Keep ranking" : "Start"}
          </Button>
          {!signedIn && (
            <Button variant="ghost" onClick={() => setSigningIn(true)} disabled={start.isPending}>
              I have an account
            </Button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

/** The eyes stand on the cover, and cannot wait. */
function CoverWithEyes({ src }: { src: string | null }) {
  const eyes = useRef<MascotHandle>(null);
  useEffect(() => {
    const timer = setTimeout(() => eyes.current?.play("eager"), 900);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="flex flex-col items-center">
      {/* 8% is the empty margin of the symbol: the eyes stand on the edge. */}
      <div className="h-14 translate-y-[8%] sm:h-18" aria-hidden>
        <MascotSymbol ref={eyes} className="block h-full" />
      </div>
      <Cover src={src} className="w-52 shadow-2xl sm:w-64 lg:w-80" />
    </div>
  );
}

interface ResultProps {
  token: string;
  invite: Invite;
  comparison: InviteComparison;
  compatibility: Compatibility;
  playlistId: number;
}

function Result({ token, invite: { sender, title, befriends }, comparison: { relation, my_top, their_top }, compatibility, playlistId }: ResultProps) {
  const name = sender.username;
  const client = useQueryClient();
  const { data: me } = useMe();
  const { data: playlist } = usePlaylist(playlistId);
  const [signingUp, setSigningUp] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => pendingInvite.forget(playlistId), [playlistId]);

  const befriend = useMutation({
    mutationFn: () => api.acceptInviteFriend(token),
    onSuccess: () => {
      toast.success(`You and ${name} are friends`);
      for (const key of ["invites", "friends", "profile", "suggestions", "similar-people", "friend-rankings"]) void client.invalidateQueries({ queryKey: [key] });
    },
    onError: (error) => toast.error(error.message),
  });
  const share = percent(compatibility.score);
  const canBefriend = befriends && relation !== "friends";

  return (
    <div className="flex w-full max-w-2xl animate-in flex-col items-center text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4">
      <div className="flex -space-x-3">
        {me && <Avatar person={me} className="size-14 ring-4 ring-page" />}
        <Avatar person={sender} className="size-14 ring-4 ring-page" />
      </div>
      <p className="mt-4 font-display text-8xl leading-none font-extrabold text-primary-text tabular-nums sm:text-9xl">{share}</p>
      <h1 className="mt-4 text-3xl leading-[1.1] wrap-break-word sm:text-4xl">{verdict(compatibility.score)}</h1>
      <p className="mt-2 text-balance text-muted-foreground">
        With {name}, on {title}. {prediction(compatibility.score)}
      </p>

      {/* Before the details: nobody has to scroll to stay. */}
      <div className="mt-8 flex w-full flex-col items-center gap-3">
        {me?.is_guest ? (
          <>
            <Button size="lg" className="max-sm:w-full" onClick={() => setSigningUp(true)}>
              {canBefriend ? <><UserPlusIcon /> <span className="max-w-[60vw] truncate">Be friends with {name}</span></> : "Keep my ranking"}
            </Button>
            <p className="text-sm text-muted-foreground">Create an account, or your ranking is deleted after 24 hours.</p>
          </>
        ) : canBefriend ? (
          <Button size="lg" className="max-sm:w-full" busy={befriend.isPending} onClick={() => befriend.mutate()}>
            <UserPlusIcon /> <span className="max-w-[60vw] truncate">Be friends with {name}</span>
          </Button>
        ) : (
          playlist?.role === "owner" && (
            <Button size="lg" className="max-sm:w-full" onClick={() => setSharing(true)}>
              <ShareIcon /> Ask another friend
            </Button>
          )
        )}
      </div>

      <div className="mt-8 grid w-full gap-8 rounded-3xl bg-card p-6 text-left sm:grid-cols-2 sm:p-8">
        <Top title="Your top 3" tracks={my_top} />
        <Top title={`${name}'s top 3`} tracks={their_top} />
        {compatibility.both_love.length > 0 && <Songs title="You both love" songs={compatibility.both_love} name={name} />}
        {compatibility.disagreements.length > 0 && <Songs title="You disagree on" songs={compatibility.disagreements} name={name} />}
      </div>

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <SendButton
            variant="secondary"
            className="max-w-full"
            copied="Result copied"
            icon={hasShareMenu() ? <SendIcon /> : <CopyIcon />}
            message={{ text: `We are ${share} compatible on ${title}.`, url: inviteUrl(token) }}
          >
            {hasShareMenu() ? `Tell ${name}` : `Copy the result for ${name}`}
          </SendButton>
          <Link to={`/playlists/${playlistId}/duel`} viewTransition state={{ from: `/playlists/${playlistId}`, goOn: true }} className={buttonVariants({ variant: "secondary" })}>
            Keep ranking
          </Link>
          <Link to={`/playlists/${playlistId}`} className={buttonVariants({ variant: "ghost" })}>
            Your ranking
          </Link>
        </div>

      {/* Stays after the account exists: its last question is the name. */}
      <CreateAccountDialog open={signingUp} onOpenChange={setSigningUp} onCreated={() => canBefriend && befriend.mutate()} />
      {playlist && me?.is_guest === false && <ShareDialog playlist={playlist} open={sharing} onOpenChange={setSharing} />}
    </div>
  );
}

/** Without the covers, which are all the same in an album. */
function Top({ title, tracks }: { title: string; tracks: InviteComparison["my_top"] }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-4 font-sans text-base font-semibold tracking-normal">{title}</h3>
      <ol className="space-y-3">
      {tracks.map((track, i) => (
        <li key={track.track_id} className="flex items-center gap-3">
          <span className="w-5 font-display text-2xl font-extrabold text-primary-text tabular-nums">{i + 1}</span>
          <span className="min-w-0 truncate text-sm font-medium" data-tip={track.title}>
            {track.title}
          </span>
        </li>
      ))}
      </ol>
    </section>
  );
}
