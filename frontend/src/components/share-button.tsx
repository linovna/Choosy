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
import { cn } from "@/lib/cn";
import { hasShareMenu, inviteUrl } from "@/lib/invites";
import { authorOf } from "@/lib/kinds";
import { friendsQuery, inviteLinkQuery, keep, membersQuery, useMe, usePlaylistMutation } from "@/lib/queries";

/** Sends the ranking to a friend. Once several people rank it, their pictures open the window on them. */
export function ShareButton({ playlist, onSignUp }: { playlist: Playlist; onSignUp: () => void }) {
  const [open, setOpen] = useState(false);
  const [onPeople, setOnPeople] = useState(false);
  const show = (people: boolean) => {
    setOnPeople(people);
    setOpen(true);
  };
  const { data: me } = useMe();
  const shared = playlist.nb_members > 0;
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: shared && playlist.role !== "viewer" });
  if (!me || playlist.role === "viewer") return null;

  return (
    <>
      {playlist.role === "owner" && (
        <Button variant="secondary" size="lg" onClick={() => show(false)} className="max-sm:px-4">
          <ShareIcon /> Share
        </Button>
      )}
      {shared && (
        <button
          type="button"
          onClick={() => show(true)}
          aria-label={`Shared: ${plural(playlist.nb_members + 1, "person", "people")}`}
          // A phone has no room for both, and "Share" opens the same window.
          className={cn("flex h-10 items-center rounded-full px-1.5 transition-colors hover:bg-foreground/10", playlist.role === "owner" && "max-sm:hidden")}
        >
          {members && <AvatarStack people={members} />}
        </button>
      )}
      {me.is_guest ? (
        <Dialog open={open} onOpenChange={setOpen} title="Share" description="Your friends rank the same music, then you see how much you agree. It takes an account, so that your ranking is still there when they answer.">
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
        <ShareDialog playlist={playlist} open={open} onOpenChange={setOpen} onPeople={onPeople} />
      )}
    </>
  );
}

interface ShareDialogProps {
  playlist: Playlist;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens on the people who rank it together. */
  onPeople?: boolean;
}

/** One thing to do, send the link. Ranking together is rarer and takes choosing people: it has a view of its own, the only one of a member. */
export function ShareDialog({ playlist, open, onOpenChange, onPeople = false }: ShareDialogProps) {
  const isOwner = playlist.role === "owner";
  const [people, setPeople] = useState(onPeople);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setPeople(onPeople);
  }
  if (!isOwner || people)
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Rank together"
        description={isOwner && "Invite your friends to rank it with you."}
        onBack={isOwner ? () => setPeople(false) : undefined}
      >
        <People playlist={playlist} isOwner={isOwner} />
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Share">
      <SendLink playlist={playlist} />
      <TogetherRow playlist={playlist} onClick={() => setPeople(true)} />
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
          <p className="mt-1.5 text-sm text-muted-foreground">{error ? `${error.message}.` : "Your friend ranks it too, no account needed. Then you compare."}</p>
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
function People({ playlist, isOwner }: { playlist: Playlist; isOwner: boolean }) {
  const id = playlist.playlist_id;
  const members = useQuery(membersQuery(id));
  const friends = useQuery({ ...friendsQuery, enabled: isOwner });
  const add = usePlaylistMutation(
    (userId: number) => api.addMember(id, userId),
    (client, all) => keep.members(client, id, all),
  );
  const remove = usePlaylistMutation((userId: number) => api.removeMember(id, userId));
  const busy = add.isPending || remove.isPending;
  const error = members.error ?? friends.error;

  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!members.data || (isOwner && !friends.data)) return <Skeleton className="h-14" />;

  const inside = new Set(members.data.map((m) => m.user_id));
  const others = friends.data?.friends.filter((f) => !inside.has(f.user_id)) ?? [];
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
            {isOwner && !m.is_owner && (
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
      {isOwner && (others.length > 0 || friends.data?.friends.length === 0) && (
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
