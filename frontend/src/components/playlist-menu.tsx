import { EllipsisIcon, LogOutIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { VisibilityField } from "@/components/visibility";
import { api, type Playlist } from "@/lib/api";
import { plural } from "@/lib/format";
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
  return props.playlist.role === "owner" ? <OwnerMenu {...props} canShow={!me.is_guest} /> : <MemberMenu {...props} userId={me.user_id} />;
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

function OwnerMenu({ playlist, onGone, canShow }: PlaylistMenuProps & { canShow: boolean }) {
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const remove = usePlaylistMutation(() => api.deletePlaylist(playlist.playlist_id));

  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={`Options for ${playlist.title}`}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          {(playlist.kind === "playlist" || canShow) && (
            <MenuItem onClick={() => setDialog("edit")}>
              <PencilIcon /> Edit
            </MenuItem>
          )}
          <MenuItem destructive onClick={() => setDialog("delete")}>
            <Trash2Icon /> Delete
          </MenuItem>
        </MenuContent>
      </Menu>

      <EditDialog
        key={`${playlist.title}|${playlist.picture_big}|${playlist.visibility}`}
        playlist={playlist}
        canShow={canShow}
        open={dialog === "edit"}
        onOpenChange={(open) => setDialog(open ? "edit" : null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title={`Delete ${playlist.title}?`}
        description={`Its ranking and ${plural(playlist.nb_comparisons, "duel")} will be lost${playlist.nb_members > 0 ? " for everyone" : ""}. The ${playlist.kind} on Deezer is not touched.`}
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

/** The title and the cover of an album are the same for everyone. `canShow`: a guest has no friends and no profile, hence no choice of visibility. */
function EditDialog({ playlist, canShow, ...dialog }: { playlist: Playlist; canShow: boolean; open: boolean; onOpenChange: (open: boolean) => void }) {
  const isAlbum = playlist.kind === "album";
  const [title, setTitle] = useState(playlist.title);
  const [picture, setPicture] = useState(playlist.picture_big ?? "");
  const [visibility, setVisibility] = useState(playlist.visibility);
  const save = usePlaylistMutation(() =>
    api.updatePlaylist(playlist.playlist_id, {
      ...(!isAlbum && { title: title.trim() }),
      ...(canShow && { visibility }),
      ...(!isAlbum && picture.trim() && picture !== playlist.picture_big ? { picture_med: picture.trim(), picture_big: picture.trim() } : {}),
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
    <Dialog {...dialog} title={`Edit ${playlist.kind}`} description={isAlbum ? undefined : "Only here: nothing changes on Deezer."}>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        {!isAlbum && (
          <>
            <Field label="Title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
            <Field label="Cover image link" name="picture" type="url" value={picture} onChange={(e) => setPicture(e.target.value)} />
          </>
        )}
        {canShow && <VisibilityField value={visibility} onChange={setVisibility} />}
        {save.error && <ErrorText>{save.error.message}</ErrorText>}
        <DialogFooter>
          <Button type="submit" busy={save.isPending} disabled={!title.trim()}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
