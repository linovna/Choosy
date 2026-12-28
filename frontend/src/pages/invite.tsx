import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, LockIcon, ShareIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { SignInForm } from "@/components/account-form";
import { Avatar } from "@/components/avatar";
import { DuelIcon } from "@/components/brand";
import { Songs } from "@/components/comparison";
import { Cover } from "@/components/cover";
import { CreateAccountDialog } from "@/components/create-account-dialog";
import { ErrorState } from "@/components/feedback";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { InviteFrame, LinkGone } from "@/components/invite-frame";
import { QuietRow } from "@/components/quiet-row";
import { StoryDialog } from "@/components/story-dialog";
import { Field } from "@/components/ui/field";
import { ShareDialog } from "@/components/share-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { api, ApiError, MAX_NAME_LENGTH, session, type Compatibility, type Invite, type InviteComparison } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { prediction, verdict } from "@choosy/shared/compatibility";
import { percent, tn } from "@choosy/shared/format";
import { groupPath, inviteUrl, pendingInvite } from "@/lib/invites";
import { loadApp, preloadDuel } from "@/lib/load-app";
import { t } from "@choosy/shared/i18n";
import { asksQuery, inviteComparisonQuery, inviteGroupQuery, inviteQuery, useIsSignedIn, useMe, usePlaylist } from "@choosy/shared/queries";
import { compatibilityStory } from "@choosy/shared/story";

/** Where a link sent by someone leads: their invitation, then how much we agree. */
export function InvitePage() {
  const token = useParams().token ?? "";
  const signedIn = useIsSignedIn();
  // Someone else who answered, from the page of the group; the sender without it.
  const person = Number(useSearchParams()[0].get("with")) || undefined;
  const invite = useQuery(inviteQuery(token));
  const comparison = useQuery({ ...inviteComparisonQuery(token, person), enabled: signedIn });
  // The duel is nearly always next.
  useEffect(() => {
    const timer = setTimeout(preloadDuel, 500);
    return () => clearTimeout(timer);
  }, []);

  const error = invite.error ?? (signedIn ? comparison.error : null);
  if (error instanceof ApiError && error.status === 404) return <LinkGone />;
  if (error) return <InviteFrame><ErrorState error={error} onRetry={() => void Promise.all([invite.refetch(), signedIn && comparison.refetch()])} /></InviteFrame>;
  if (!invite.data || (signedIn && !comparison.data)) return <InviteFrame />;
  const mine = signedIn ? comparison.data : undefined;
  // It shows their ranking as long as nobody answered.
  if (mine?.is_sender && !mine.compatibility) return <Navigate to={groupPath(token)} replace />;

  const { sender, title } = invite.data;
  return (
    <InviteFrame cover={invite.data.picture_med}>
      <title>{t("{page} · Choosy", { page: mine?.compatibility ? t("You and {name}", { name: mine.person.username }) : t("{name} ranked {title}", { name: sender.username, title }) })}</title>
      {mine?.compatibility && mine.playlist_id ? (
        <Result token={token} invite={invite.data} comparison={mine} compatibility={mine.compatibility} playlistId={mine.playlist_id} />
      ) : (
        <Invitation token={token} invite={invite.data} comparison={mine} />
      )}
    </InviteFrame>
  );
}

function Invitation({ token, invite, comparison }: { token: string; invite: Invite; comparison?: InviteComparison }) {
  const { sender, title } = invite;
  const navigate = useNavigate();
  const signedIn = useIsSignedIn();
  const [signingIn, setSigningIn] = useState(false);
  const [draft, setDraft] = useState({ email: "", password: "" });
  const client = useQueryClient();
  const pending = comparison?.has_joined === true && comparison.waiting_for === "me";
  // Their duels are played: only their agreement is missing, or their name.
  const isReady = !!comparison?.playlist_id && comparison.waiting_for === null;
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

  const see = useMutation({
    mutationFn: async (name: string | null) => {
      await (name === null ? api.startInvite(token) : api.nameInInvite(token, name));
      await client.invalidateQueries({ queryKey: ["invites", token] });
      void client.invalidateQueries({ queryKey: asksQuery.queryKey });
    },
    onError: (error) => toast.error(error.message),
  });

  if (comparison?.needs_name) return <WhoAreYou sender={sender} busy={see.isPending} onAnswer={see.mutate} />;
  return (
    <div className="flex w-full max-w-md animate-in flex-col items-center gap-6 text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4 lg:max-w-4xl lg:flex-row lg:gap-16 lg:text-left">
      <CoverWithEyes src={invite.picture_big ?? invite.picture_med} />
      <div className="flex w-full min-w-0 flex-col items-center lg:flex-1 lg:items-start">
      <p className="flex max-w-full items-center gap-2 font-semibold">
        <Avatar person={sender} className="size-8" />
        <span className="truncate">{sender.username}</span>
      </p>
      <h1 className="mt-3 text-3xl leading-[1.1] wrap-break-word sm:text-5xl">
        {waits ? t("{name} is ranking it again", { name: sender.username }) : pending ? t("A few more duels") : t("I ranked {title}. Would you agree?", { title })}
      </h1>
      <p className="mt-4 text-balance text-muted-foreground">
        {waits
          ? t("Come back to this link once they are done, to see how much you agree.")
          : pending
            ? t("Then you see how much you agree with {name}.", { name: sender.username })
            : isReady
              ? t("You ranked {title} too.", { title })
              : t("Pick your favourites two songs at a time, then see how much you agree.")}
      </p>
      {signingIn && !signedIn ? (
        <section aria-label={t("Sign in")} className="mt-8 w-full text-left">
          <SignInForm
            draft={draft}
            onDraftChange={setDraft}
            onLeave={() => setSigningIn(false)}
            buttons={({ label, busy, back }) => (
              <div className="mt-5 flex flex-col gap-2">
                <Button type="submit" size="lg" busy={busy}>{label}</Button>
                <Button variant="ghost" onClick={back ?? undefined} disabled={busy}>{t("Back")}</Button>
              </div>
            )}
          />
        </section>
      ) : (
        <div className="mt-8 flex w-full flex-col gap-2">
          {isReady ? (
            <Button size="lg" busy={see.isPending} onClick={() => see.mutate(null)}>
              {t("See how much you agree")}
            </Button>
          ) : (
            <Button size="lg" busy={start.isPending} onClick={() => start.mutate()}>
              {!start.isPending && <DuelIcon className="size-7" />} {pending || waits ? t("Keep ranking") : t("Start")}
            </Button>
          )}
          {!signedIn && (
            <Button variant="ghost" onClick={() => setSigningIn(true)} disabled={start.isPending}>
              {t("I have an account")}
            </Button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

/** A guest has no name, and the sender has to recognise them: asked when they want to see the result, not before. */
function WhoAreYou({ sender, busy, onAnswer }: { sender: Invite["sender"]; busy: boolean; onAnswer: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className="flex w-full max-w-md animate-in flex-col items-center text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onAnswer(name.trim());
      }}
    >
      <Avatar person={sender} className="size-14" />
      <h1 className="mt-4 text-3xl leading-[1.1] wrap-break-word sm:text-5xl">{t("Your result is ready")}</h1>
      <Field label={t("What does {name} call you?", { name: sender.username })} name="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME_LENGTH} autoComplete="given-name" autoFocus required className="mt-8 w-full text-left" />
      <Button type="submit" size="lg" className="mt-3 w-full" busy={busy} disabled={!name.trim()}>
        {t("See how much you agree")}
      </Button>
    </form>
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

function Result({ token, invite: { befriends, title, picture_med, picture_big }, comparison: { person, is_sender, relation, is_brief, nb_people, my_top, their_top }, compatibility, playlistId }: ResultProps) {
  const name = person.username;
  // Not the sender: the link says nothing of a friendship with them.
  const isOther = useSearchParams()[0].has("with");
  const { data: group } = useQuery({ ...inviteGroupQuery(token), enabled: !is_brief });
  const others = group?.people ?? [];
  const [making, setMaking] = useState(false);
  const client = useQueryClient();
  const { data: me } = useMe();
  const { data: playlist } = usePlaylist(playlistId);
  const [signingUp, setSigningUp] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => pendingInvite.forget(playlistId), [playlistId]);

  const befriend = useMutation({
    mutationFn: () => api.acceptInviteFriend(token),
    onSuccess: () => {
      toast.success(t("You and {name} are friends", { name }));
      for (const key of ["invites", "friends", "profile", "suggestions", "similar-people", "friend-rankings"]) void client.invalidateQueries({ queryKey: [key] });
    },
    onError: (error) => toast.error(error.message),
  });
  const share = percent(compatibility.score);
  const canBefriend = befriends && !isOther && !is_sender && relation !== "friends";

  return (
    <div className="flex w-full max-w-2xl animate-in flex-col items-center text-center duration-500 ease-out-soft fade-in slide-in-from-bottom-4">
      <div className="flex -space-x-3">
        {me && <Avatar person={me} className="size-14 ring-4 ring-page" />}
        <Avatar person={person} className="size-14 ring-4 ring-page" />
      </div>
      <p className="mt-4 font-display text-8xl leading-none font-extrabold text-primary-text tabular-nums sm:text-9xl">{share}</p>
      <h1 className="mt-4 text-3xl leading-[1.1] wrap-break-word sm:text-4xl">{verdict(compatibility.score)}</h1>
      <p className="mt-2 text-balance text-muted-foreground">
        {t("With {name}, on {title}.", { name, title })} {prediction(compatibility.score)}
      </p>

      {/* Before the details: nobody has to scroll to stay. */}
      <div className="mt-8 flex w-full flex-col items-center gap-3">
        {me?.is_guest ? (
          <>
            <Button size="lg" className="max-sm:w-full" onClick={() => setSigningUp(true)}>
              {t("See everything")}
            </Button>
            <p className="text-sm text-balance text-muted-foreground">{t("With a free account, which keeps your ranking.")}</p>
          </>
        ) : canBefriend ? (
          <Button size="lg" className="max-sm:w-full" busy={befriend.isPending} onClick={() => befriend.mutate()}>
            <UserPlusIcon /> <span className="max-w-[60vw] truncate">{t("Be friends with {name}", { name })}</span>
          </Button>
        ) : (
          playlist?.role === "owner" && (
            <Button size="lg" className="max-sm:w-full" onClick={() => setSharing(true)}>
              <ShareIcon /> {t("Ask another friend")}
            </Button>
          )
        )}
      </div>

      <div className="mt-8 grid w-full gap-8 rounded-3xl bg-card p-6 text-left sm:grid-cols-2 sm:p-8">
        <Top title={t("Your top 3")} tracks={my_top} />
        <Top title={t("{name}'s top 3", { name })} tracks={their_top} />
        {compatibility.both_love.length > 0 && <Songs title={t("You both love")} songs={compatibility.both_love} name={name} />}
        {compatibility.disagreements.length > 0 && <Songs title={t("You disagree on")} songs={compatibility.disagreements} name={name} />}
      </div>
      {is_brief && <Locked people={nb_people} onOpen={() => setSigningUp(true)} />}

      <div className="mt-4 w-full rounded-3xl bg-card px-6 py-3 sm:px-8">
        {others.length > 1 && (
          <QuietRow
            to={groupPath(token)}
            icon={<UsersIcon />}
            people={others}
            title={t("See everyone")}
            detail={tn(others.length + 1, "{n} person ranked it", "{n} people ranked it")}
          />
        )}
        <QuietRow onClick={() => setMaking(true)} icon={<ImageIcon />} title={t("Make a story")} detail={t("Your result as an image")} />
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to={`/playlists/${playlistId}/duel`} viewTransition state={{ from: `/playlists/${playlistId}`, goOn: true }} className={buttonVariants({ variant: "secondary" })}>
          {t("Keep ranking")}
        </Link>
        <Link to={`/playlists/${playlistId}`} className={buttonVariants({ variant: "ghost" })}>
          {t("Your ranking")}
        </Link>
      </div>
      {me && (
        <StoryDialog
          open={making}
          onOpenChange={setMaking}
          url={inviteUrl(group?.token ?? token)}
          stories={[compatibilityStory({ me, person, score: compatibility.score, title, cover: picture_big ?? picture_med, disagreement: compatibility.disagreements[0] })]}
        />
      )}

      {/* Stays after the account exists: its last question is the name. */}
      <CreateAccountDialog
        open={signingUp}
        onOpenChange={setSigningUp}
        onCreated={() => {
          void client.invalidateQueries({ queryKey: ["invites", token] });
          if (canBefriend) befriend.mutate();
        }}
      />
      {playlist && me?.is_guest === false && <ShareDialog playlist={playlist} open={sharing} onOpenChange={setSharing} />}
    </div>
  );
}

/** What an account shows, out of focus behind a lock: enough to see that there is more. */
function Locked({ people, onOpen }: { people: number; onOpen: () => void }) {
  const others = people > 2;
  return (
    <button type="button" onClick={onOpen} className="group relative mt-4 w-full overflow-hidden rounded-3xl bg-card text-left">
      <ul aria-hidden className="space-y-4 p-6 blur-[6px] select-none sm:p-8">
        {["62%", "48%", "55%"].map((width, i) => (
          <li key={width} className="flex items-center gap-3">
            <span className={cn("size-9 rounded-full", ["bg-primary/60", "bg-gold/60", "bg-diamond/60"][i])} />
            <span className="h-3 rounded-full bg-foreground/25" style={{ width }} />
            <span className="ml-auto font-display text-xl font-extrabold">{["81%", "64%", "37%"][i]}</span>
          </li>
        ))}
      </ul>
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/40 px-6 text-center transition-colors group-hover:bg-card/25">
        <span className="grid size-11 place-items-center rounded-full bg-elevated">
          <LockIcon className="size-5" />
        </span>
        <span className="font-semibold">{others ? tn(people, "{n} person ranked it", "{n} people ranked it") : t("Every song, side by side")}</span>
        <span className="text-sm text-balance text-muted-foreground">
          {others ? t("How much each one agrees with you, and the songs you all love") : t("The songs you both love, and every place you disagree")}
        </span>
      </span>
    </button>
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
