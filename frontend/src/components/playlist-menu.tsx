import { EllipsisIcon, EyeIcon, EyeOffIcon, LogOutIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { api, type Playlist } from "@/lib/api";
import { exact, plural } from "@/lib/format";
import { useMe, usePlaylistMutation } from "@/lib/queries";

interface PlaylistMenuProps {
  playlist: Playlist;
  /** The playlist is no longer theirs to see: deleted or left. */
  onGone?: () => void;
}

/** "…" button of a playlist: its owner edits or deletes it, a member leaves it. */
export function PlaylistMenu(props: PlaylistMenuProps) {
  const { data: me } = useMe();
  if (!me || props.playlist.role === "viewer") return null;
  return props.playlist.role === "owner" ? <OwnerMenu {...props} canHide={!me.is_guest} /> : <MemberMenu {...props} userId={me.user_id} />;
}

function MemberMenu({ playlist, onGone, userId }: PlaylistMenuProps & { userId: number }) {
  const [leaving, setLeaving] = useState(false);
  const leave = usePlaylistMutation(() => api.removeMember(playlist.playlist_id, userId));
  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={`Options for ${playlist.title}`}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          <MenuItem destructive onClick={() => setLeaving(true)}>
            <LogOutIcon /> Leave
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={`Leave ${playlist.title}?`}
        description={`Your duels stay in the ranking. Only ${playlist.owner.username} can add you again.`}
        confirmLabel="Leave"
        busy={leave.isPending}
        error={leave.error?.message}
        onConfirm={() => leave.mutate(undefined, { onSuccess: onGone })}
      />
    </>
  );
}

/** `canHide`: a guest has no profile to hide it from. */
function OwnerMenu({ playlist, onGone, canHide }: PlaylistMenuProps & { canHide: boolean }) {
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const hide = usePlaylistMutation((is_hidden: boolean) => api.updatePlaylist(playlist.playlist_id, { is_hidden }));
  const remove = usePlaylistMutation(() => api.deletePlaylist(playlist.playlist_id));

  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={`Options for ${playlist.title}`}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          {/* The title and the cover of an album are the same for everyone. */}
          {playlist.kind === "playlist" && (
            <MenuItem onClick={() => setDialog("edit")}>
              <PencilIcon /> Edit
            </MenuItem>
          )}
          {canHide && (
            <MenuItem onClick={() => hide.mutate(!playlist.is_hidden, { onError: (error) => toast.error(error.message) })}>
              {playlist.is_hidden ? <EyeIcon /> : <EyeOffIcon />} {playlist.is_hidden ? "Show on profile" : "Hide from profile"}
            </MenuItem>
          )}
          <MenuItem destructive onClick={() => setDialog("delete")}>
            <Trash2Icon /> Delete
          </MenuItem>
        </MenuContent>
      </Menu>

      <EditDialog
        key={`${playlist.title}|${playlist.picture_big}`}
        playlist={playlist}
        open={dialog === "edit"}
        onOpenChange={(open) => setDialog(open ? "edit" : null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title={`Delete ${playlist.title}?`}
        description={`Its ranking and ${plural(playlist.nb_comparisons, "duel", "duels", exact)} will be lost${playlist.nb_members > 0 ? " for everyone" : ""}. The ${playlist.kind} on Deezer is not touched.`}
        confirmLabel="Delete"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(`${playlist.title} deleted`);
              onGone?.();
            },
          })
        }
      />
    </>
  );
}

function EditDialog({ playlist, ...dialog }: { playlist: Playlist; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [title, setTitle] = useState(playlist.title);
  const [picture, setPicture] = useState(playlist.picture_big ?? "");
  const save = usePlaylistMutation(() =>
    api.updatePlaylist(playlist.playlist_id, {
      title: title.trim(),
      ...(picture.trim() && picture !== playlist.picture_big ? { picture_med: picture.trim(), picture_big: picture.trim() } : {}),
    }),
  );
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // Not through the options of mutate: the new title gives this dialog a new key, and they are dropped with it.
    save.mutateAsync(undefined).then(
      () => dialog.onOpenChange(false),
      () => undefined, // shown in the dialog
    );
  };
  return (
    <Dialog {...dialog} title="Edit playlist" description="Only here: nothing changes on Deezer.">
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
        <Field
          label="Cover image link"
          name="picture"
          type="url"
          value={picture}
          onChange={(e) => setPicture(e.target.value)}
          error={save.error?.message}
        />
        <DialogFooter>
          <Button type="submit" busy={save.isPending} disabled={!title.trim()}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
