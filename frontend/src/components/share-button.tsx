import { useQuery } from "@tanstack/react-query";
import { PlusIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { api, type Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
import { friendsQuery, membersQuery, useMe, usePlaylistMutation } from "@/lib/queries";

const SHOWN_AVATARS = 4;

/** Who ranks this playlist. Its owner adds friends here, and their duels move the same ratings. */
export function ShareButton({ playlist }: { playlist: Playlist }) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  const shared = playlist.nb_members > 0;
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: shared });
  if (!me || me.is_guest) return null;

  return (
    <>
      {shared ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Shared: ${plural(playlist.nb_members + 1, "person", "people")}`}
          className="flex h-10 items-center -space-x-2 rounded-full px-1.5 transition-colors hover:bg-foreground/10"
        >
          {members?.slice(0, SHOWN_AVATARS).map((m) => (
            // Opaque under the tint, so that the circles do not show through each other.
            <span key={m.user_id} className="rounded-full bg-page ring-2 ring-page" title={m.username}>
              <Avatar name={m.username} className="size-8 text-sm" />
            </span>
          ))}
          {members && members.length > SHOWN_AVATARS && (
            <span className="grid size-8 place-items-center rounded-full bg-elevated text-xs font-semibold ring-2 ring-page">
              +{members.length - SHOWN_AVATARS}
            </span>
          )}
        </button>
      ) : (
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Share with friends" title="Share with friends">
          <UserPlusIcon />
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen} title="Rank together">
        <People playlist={playlist} isOwner={playlist.owner.user_id === me.user_id} />
      </Dialog>
    </>
  );
}

/** Mounted with the dialog only, so that friends are not loaded for nothing. */
function People({ playlist, isOwner }: { playlist: Playlist; isOwner: boolean }) {
  const id = playlist.playlist_id;
  const members = useQuery(membersQuery(id));
  const friends = useQuery({ ...friendsQuery, enabled: isOwner });
  const add = usePlaylistMutation((userId: number) => api.addMember(id, userId));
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
      <ul aria-label="In this playlist" className="max-h-64 space-y-3 overflow-y-auto">
        {members.data.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3">
            <Avatar name={m.username} className="size-10" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium">{m.username}</p>
              <p className="text-muted-foreground">
                {m.is_owner && "Owner, "}
                {plural(m.nb_comparisons, "duel")}
              </p>
            </div>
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
          </li>
        ))}
      </ul>
      {isOwner && (others.length > 0 || friends.data?.friends.length === 0) && (
        <section className="border-t pt-5">
          <h3 className="mb-3 font-sans text-sm font-semibold tracking-normal">Your friends</h3>
          {others.length > 0 ? (
            <ul className="max-h-52 space-y-3 overflow-y-auto">
              {others.map((f) => (
                <li key={f.user_id} className="flex items-center gap-3">
                  <Avatar name={f.username} className="size-10" />
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{f.username}</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => add.mutate(f.user_id, { onError })}
                    aria-label={`Add ${f.username}`}
                  >
                    <PlusIcon /> Add
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <Link to="/friends" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Find friends
            </Link>
          )}
        </section>
      )}
    </>
  );
}
