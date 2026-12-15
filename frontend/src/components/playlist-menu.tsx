import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { api, type Playlist } from "@/lib/api";
import { exact, plural } from "@/lib/format";
import { usePlaylistMutation } from "@/lib/queries";

/** "…" button of a playlist: edit, delete. */
export function PlaylistMenu({ playlist, onDeleted }: { playlist: Playlist; onDeleted?: () => void }) {
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const remove = usePlaylistMutation(() => api.deletePlaylist(playlist.playlist_id));

  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={`Options for ${playlist.title}`}>
          <EllipsisIcon />
        </MenuTrigger>
        <MenuContent>
          <MenuItem onClick={() => setDialog("edit")}>
            <PencilIcon /> Edit
          </MenuItem>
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
        description={`Its ranking and ${plural(playlist.nb_comparisons, "duel", "duels", exact)} will be lost. The playlist on Deezer is not touched.`}
        confirmLabel="Delete"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(`${playlist.title} deleted`);
              onDeleted?.();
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
    save.mutate(undefined, { onSuccess: () => dialog.onOpenChange(false) });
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
