import { useQuery } from "@tanstack/react-query";
import { ChevronRightIcon, LinkIcon, PlusIcon, ShareIcon, UsersIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AvatarStack } from "@/components/avatar";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { Skeleton } from "@/components/feedback";
import { PersonRow } from "@/components/person-row";
import { SendButton } from "@/components/send-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch";
import { api, type Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
import { hasShareMenu, inviteUrl } from "@/lib/invites";
import { authorOf } from "@/lib/kinds";
import { friendsQuery, inviteLinkQuery, keep, membersQuery, useMe, usePlaylistMutation } from "@/lib/queries";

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
        <Dialog open={open} onOpenChange={setOpen} title={title} description="Your friends rank the same music, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.">
          <Button
            size="lg"
            onClick={() => {
              setOpen(false);
              onSignUp();
            }}
          >
            Create an account
          </Button>
        </Dialog>
      ) : (
        <ShareDialog playlist={playlist} title={title} open={open} onOpenChange={setOpen} />
      )}
    </>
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
  const [people, setPeople] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setPeople(false);
  }
  if (people)
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Rank together"
        description="One ranking for all of you: its ratings are the average of everyone’s. Add friends to rank it with you."
        onBack={() => setPeople(false)}
      >
        <People playlist={playlist} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <SendLink playlist={playlist} />
      {playlist.role === "owner" && <TogetherRow playlist={playlist} onClick={() => setPeople(true)} />}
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
    <div className="border-t pt-3">
      <button
        type="button"
        onClick={onClick}
        className="-mx-3 -mb-3 flex min-h-14 w-[calc(100%+1.5rem)] items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-foreground/10"
      >
        {faces.length > 0 ? (
          <span className="[&_span]:ring-popover" aria-hidden>
            <AvatarStack people={faces} />
          </span>
        ) : (
          <UsersIcon className="size-5 text-muted-foreground" aria-hidden />
        )}
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold">Rank together</span>
          <span className="block truncate text-muted-foreground">{shared ? plural(playlist.nb_members + 1, "person", "people") : "One ranking for all of you"}</span>
        </span>
        <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </div>
  );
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
