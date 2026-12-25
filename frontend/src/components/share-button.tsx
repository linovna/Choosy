import { useQuery } from "@tanstack/react-query";
import { ImageIcon, LinkIcon, MessageCircleHeartIcon, PlusIcon, ShareIcon, UsersIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { Skeleton } from "@/components/feedback";
import { PersonRow } from "@/components/person-row";
import { QuietRow } from "@/components/quiet-row";
import { SendButton } from "@/components/send-button";
import { storiesOf } from "@choosy/shared/ranking-stories";
import { StoryView } from "@/components/story-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch";
import { api, type Playlist } from "@choosy/shared/api";
import { plural } from "@choosy/shared/format";
import { groupPath, hasShareMenu, inviteUrl } from "@/lib/invites";
import { authorOf } from "@choosy/shared/kinds";
import { dressOf } from "@choosy/shared/trophies/skins";
import { friendsQuery, inviteLinkQuery, keep, membersQuery, tracksQuery, useMe, usePlaylistMutation } from "@choosy/shared/queries";
import { useStoryLink } from "@/lib/ranking-stories";

interface ShareButtonProps {
  /** One that I rank. */
  playlist: Playlist;
  /** Says that mine is sent, when the page shows the ranking of someone else. */
  title?: string;
  onSignUp: () => void;
}

/** Sends my ranking to a friend. Its owner can also rank it with them. */
export function ShareButton({ playlist, title = "Share", onSignUp }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  if (!me) return null;

  return (
    <>
      {/* The icon alone: everyone knows it, and "Rank" is what matters there. */}
      <Button variant="secondary" size="lg" aria-label="Share" data-tip="Share" onClick={() => setOpen(true)} className="w-12 px-0">
        <ShareIcon />
      </Button>
      {me.is_guest ? (
        <GuestDialog playlist={playlist} open={open} onOpenChange={setOpen} title={title} onSignUp={onSignUp} />
      ) : (
        <ShareDialog playlist={playlist} title={title} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

/** A link needs an account behind it, an image does not. */
function GuestDialog({ playlist, title, open, onOpenChange, onSignUp }: ShareDialogProps & { onSignUp: () => void }) {
  const [making, setMaking] = useState(false);
  const change = (isOpen: boolean) => {
    onOpenChange(isOpen);
    if (isOpen) setMaking(false);
  };
  if (making)
    return (
      <Dialog open={open} onOpenChange={change} title="Your story" onBack={() => setMaking(false)}>
        <RankingStory playlist={playlist} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={change} title={title ?? "Share"} description="Your friends rank the same music, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.">
      <Button
        size="lg"
        onClick={() => {
          onOpenChange(false);
          onSignUp();
        }}
      >
        Create an account
      </Button>
      <div className="-mb-3 border-t pt-3">
        <QuietRow onClick={() => setMaking(true)} icon={<ImageIcon />} title="Make a story" detail="Your top as an image" />
      </div>
    </Dialog>
  );
}

/** At the end of a dose. A phone has the icon only: it leaves the room to the duel. */
export function OpenShare({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="lg" onClick={onClick} className="max-sm:w-12 max-sm:px-0">
      <ShareIcon /> <span className="max-sm:sr-only">Share</span>
    </Button>
  );
}

interface ShareDialogProps {
  playlist: Playlist;
  title?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** One thing to do, send the link. Ranking together is rarer and takes choosing people: it has a view of its own, for the owner, who chooses them. */
export function ShareDialog({ playlist, title = "Share", open, onOpenChange }: ShareDialogProps) {
  const [view, setView] = useState<"link" | "people" | "story">("link");
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setView("link");
  }
  if (view === "people")
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Rank together"
        description="One ranking for all of you: its ratings are the average of everyone’s. Add friends to rank it with you."
        onBack={() => setView("link")}
      >
        <People playlist={playlist} />
      </Dialog>
    );
  if (view === "story")
    return (
      <Dialog open={open} onOpenChange={onOpenChange} title="Your story" onBack={() => setView("link")}>
        <RankingStory playlist={playlist} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <SendLink playlist={playlist} />
      <div className="-mb-3 border-t pt-3">
        <AnswersRow playlist={playlist} />
        <QuietRow onClick={() => setView("story")} icon={<ImageIcon />} title="Make a story" detail="Your top as an image" />
        {playlist.role === "owner" && <TogetherRow playlist={playlist} onClick={() => setView("people")} />}
      </div>
    </Dialog>
  );
}

/** Asked for as soon as the window opens: a phone only opens its share menu right after the touch. */
function SendLink({ playlist }: { playlist: Playlist }) {
  const [befriends, setBefriends] = useState(true);
  const { data: link, error } = useQuery(inviteLinkQuery(playlist.playlist_id, befriends));
  const by = authorOf(playlist);
  const text = `I ranked ${playlist.title}${playlist.kind === "album" && by ? ` by ${by}` : ""}. Would you agree?`;
  return (
    <>
      <div className="flex items-center gap-4">
        <Cover src={playlist.picture_med} className="w-24 shrink-0 sm:w-28" />
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight font-extrabold tracking-tight">Would they agree?</p>
          <p className="mt-1.5 text-sm text-muted-foreground">{error ? `${error.message}.` : `Your friend ranks it too, no account needed. Then you compare${playlist.nb_members > 0 ? ", from your own duels only" : ""}.`}</p>
        </div>
      </div>
      {!error && (
        <>
          <SwitchField label="Offer to be friends" checked={befriends} onCheckedChange={setBefriends} />
          {/* Another link for another choice: the one copied before is no longer the right one. */}
          <SendButton
            key={String(befriends)}
            size="lg"
            copied="Link copied"
            icon={hasShareMenu() ? <ShareIcon /> : <LinkIcon />}
            message={link ? { text, url: inviteUrl(link.token) } : null}
          >
            {hasShareMenu() ? "Send to a friend" : "Copy the link"}
          </SendButton>
        </>
      )}
    </>
  );
}

/** Those who rank it already, or friends who could. */
function TogetherRow({ playlist, onClick }: { playlist: Playlist; onClick: () => void }) {
  const shared = playlist.nb_members > 0;
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: shared });
  const { data: friends } = useQuery(friendsQuery);
  const faces = (shared ? members : friends?.friends)?.slice(0, 3) ?? [];
  return (
    <QuietRow
      onClick={onClick}
      icon={<UsersIcon />}
      people={faces}
      title="Rank together"
      detail={shared ? plural(playlist.nb_members + 1, "person", "people") : "One shared ranking"}
    />
  );
}

/** Who answered my link, once someone did. */
function AnswersRow({ playlist }: { playlist: Playlist }) {
  const { data: link } = useQuery(inviteLinkQuery(playlist.playlist_id, true));
  if (!link || link.answers.length === 0) return null;
  const { answers, token } = link;
  return (
    <QuietRow
      to={groupPath(token)}
      icon={<MessageCircleHeartIcon />}
      people={answers}
      title={answers.length === 1 ? `${answers[0]!.username} answered` : `${plural(answers.length, "friend")} answered`}
      detail="Who agrees with you?"
    />
  );
}

/** Mounted once asked for: the tracks are not always there yet. */
function RankingStory({ playlist }: { playlist: Playlist }) {
  const { data: me } = useMe();
  const { data: tracks, error } = useQuery(tracksQuery(playlist.playlist_id));
  const url = useStoryLink(playlist);
  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!tracks || !url) return <Skeleton className="mx-auto aspect-9/16 h-[min(52dvh,30rem)] rounded-2xl" />;
  const stories = storiesOf(playlist, tracks, dressOf(playlist, me?.record_skin));
  if (stories.length === 0) return <p className="text-muted-foreground">Play a few duels first, so that there is something to show.</p>;
  return <StoryView stories={stories} url={url} />;
}

/** Mounted with the dialog only, so that friends are not loaded for nothing. */
function People({ playlist }: { playlist: Playlist }) {
  const id = playlist.playlist_id;
  const members = useQuery(membersQuery(id));
  const friends = useQuery(friendsQuery);
  const add = usePlaylistMutation(
    (userId: number) => api.addMember(id, userId),
    (client, all) => keep.members(client, id, all),
  );
  const remove = usePlaylistMutation((userId: number) => api.removeMember(id, userId));
  const busy = add.isPending || remove.isPending;
  const error = members.error ?? friends.error;

  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!members.data || !friends.data) return <Skeleton className="h-14" />;

  const inside = new Set(members.data.map((m) => m.user_id));
  const others = friends.data.friends.filter((f) => !inside.has(f.user_id));
  const onError = (e: Error) => toast.error(e.message);

  return (
    <>
      <ul aria-label="In this playlist">
        {members.data.map((m) => (
          <PersonRow
            key={m.user_id}
            person={m}
            detail={
              <>
                {m.is_owner && "Owner, "}
                <Count n={m.nb_comparisons} one="duel" />
              </>
            }
          >
            {!m.is_owner && (
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={busy}
                onClick={() => remove.mutate(m.user_id, { onError })}
                aria-label={`Take ${m.username} out`}
              >
                <XIcon />
              </Button>
            )}
          </PersonRow>
        ))}
      </ul>
      {(others.length > 0 || friends.data.friends.length === 0) && (
        <section className="border-t pt-5">
          <h3 className="mb-3 font-sans text-sm font-semibold tracking-normal">Your friends</h3>
          {others.length > 0 ? (
            <ul>
              {others.map((f) => (
                <PersonRow key={f.user_id} person={f}>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => add.mutate(f.user_id, { onError })}
                    aria-label={`Add ${f.username}`}
                  >
                    <PlusIcon /> Add
                  </Button>
                </PersonRow>
              ))}
            </ul>
          ) : (
            <Link to="/friends/add" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Find friends
            </Link>
          )}
        </section>
      )}
    </>
  );
}
