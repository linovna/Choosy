import { useQuery } from "@tanstack/react-query";
import { PlusIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AvatarStack } from "@/components/avatar";
import { Count } from "@/components/count";
import { Skeleton } from "@/components/feedback";
import { PersonRow } from "@/components/person-row";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, ErrorText } from "@/components/ui/dialog";
import { api, type Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
import { friendsQuery, keep, membersQuery, useMe, usePlaylistMutation } from "@/lib/queries";

/** Who ranks this playlist. Its owner adds friends here, and their duels move the same ratings. */
export function ShareButton({ playlist }: { playlist: Playlist }) {
  const [open, setOpen] = useState(false);
  const { data: me } = useMe();
  const shared = playlist.nb_members > 0;
  const { data: members } = useQuery({ ...membersQuery(playlist.playlist_id), enabled: shared && playlist.role !== "viewer" });
  if (!me || me.is_guest || playlist.role === "viewer") return null;

  return (
    <>
      {shared ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Shared: ${plural(playlist.nb_members + 1, "person", "people")}`}
          className="flex h-10 items-center rounded-full px-1.5 transition-colors hover:bg-foreground/10"
        >
          {members && <AvatarStack people={members} />}
        </button>
      ) : (
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Share with friends" title="Share with friends">
          <UserPlusIcon />
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen} title="Rank together">
        <People playlist={playlist} isOwner={playlist.role === "owner"} />
      </Dialog>
    </>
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
            username={m.username}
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
                <PersonRow key={f.user_id} username={f.username}>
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
            <Link to="/friends" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Find friends
            </Link>
          )}
        </section>
      )}
    </>
  );
}
