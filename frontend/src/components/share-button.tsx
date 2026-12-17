import { useQuery } from "@tanstack/react-query";
import { LinkIcon, PlusIcon, ShareIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AvatarStack } from "@/components/avatar";
import { Count } from "@/components/count";
import { Skeleton } from "@/components/feedback";
import { PersonRow } from "@/components/person-row";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch";
import { api, type Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { hasShareMenu, inviteUrl, sendLink } from "@/lib/invites";
import { authorOf } from "@/lib/kinds";
import { friendsQuery, inviteLinkQuery, keep, membersQuery, useMe, usePlaylistMutation } from "@/lib/queries";

/** Sends the ranking to a friend. Once several people rank it, their pictures open the same window. */
export function ShareButton({ playlist, onSignUp }: { playlist: Playlist; onSignUp: () => void }) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  const shared = playlist.nb_members > 0;
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: shared && playlist.role !== "viewer" });
  if (!me || playlist.role === "viewer") return null;

  return (
    <>
      {playlist.role === "owner" && (
        <Button variant="secondary" size="lg" onClick={() => setOpen(true)} className="max-sm:px-4">
          <ShareIcon /> Share
        </Button>
      )}
      {shared && (
        <button
          type="button"
          onClick={() => setOpen(true)}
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
        <ShareDialog playlist={playlist} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

interface ShareDialogProps {
  playlist: Playlist;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The link for anyone, then the friends who rank the same list together. A member only sees the latter. */
export function ShareDialog({ playlist, open, onOpenChange }: ShareDialogProps) {
  const isOwner = playlist.role === "owner";
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={isOwner ? "Share" : "Rank together"}>
      {isOwner && <SendLink playlist={playlist} />}
      {isOwner && (
        <div className="border-t pt-5">
          <h3 className="font-sans text-sm font-semibold tracking-normal">Rank together</h3>
          <p className="text-sm text-muted-foreground">Friends you add here play in the same ranking as you.</p>
        </div>
      )}
      <People playlist={playlist} isOwner={isOwner} />
    </Dialog>
  );
}

/** Asked for as soon as the window opens: a phone only opens its share menu right after the touch. */
function SendLink({ playlist }: { playlist: Playlist }) {
  const [befriends, setBefriends] = useState(true);
  const { data: link, error } = useQuery(inviteLinkQuery(playlist.playlist_id, befriends));
  const by = authorOf(playlist);
  const send = async () => {
    if (!link) return;
    const text = `I ranked ${playlist.title}${playlist.kind === "album" && by ? ` by ${by}` : ""}. Would you agree?`;
    if ((await sendLink(text, inviteUrl(link.token))) === "copied") toast.success("Link copied");
  };
  if (error) return <p className="text-sm text-muted-foreground">{error.message}.</p>;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">Your friend ranks it too, without an account. Then you see how much you agree.</p>
      <SwitchField label="Offer to be friends" description="Whoever opens the link can become your friend." checked={befriends} onCheckedChange={setBefriends} />
      <Button size="lg" disabled={!link} onClick={() => void send()}>
        {hasShareMenu() ? <ShareIcon /> : <LinkIcon />} {hasShareMenu() ? "Send to a friend" : "Copy the link"}
      </Button>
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
      <ul aria-label="In this playlist" className="max-h-64 overflow-y-auto">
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
            <ul className="max-h-52 overflow-y-auto">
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
