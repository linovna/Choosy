import { ArchiveIcon, ArchiveRestoreIcon, EllipsisIcon, ExternalLinkIcon, EyeIcon, EyeOffIcon, PaletteIcon, PencilIcon, RefreshCwIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { RecordSkinDialog } from "@/components/record-skin-dialog";
import { useSync } from "@/components/sync";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { api, type Playlist } from "@choosy/shared/api";
import { useRankingChange } from "@choosy/shared/changes";
import { formatDaysAgo, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { goesToDeezer, keep, useMe, usePlaylistMutation } from "@choosy/shared/queries";
import { deezerLink } from "@choosy/shared/kinds";
import { recordOf } from "@choosy/shared/ranking";

interface PlaylistMenuProps {
  playlist: Playlist;
  /** The playlist was deleted. */
  onGone?: () => void;
  /** Its page has a button for Deezer already. */
  isOnPage?: boolean;
}

/** "…" button of a playlist: everyone opens it in Deezer, its owner edits, updates or deletes it. */
export function PlaylistMenu(props: PlaylistMenuProps) {
  const { data: me } = useMe();
  if (!me) return null;
  // For those who run Choosy, on the ranking of anyone.
  const canDeleteForAll = !!me.is_admin;
  if (props.playlist.role === "viewer") return props.isOnPage && !canDeleteForAll ? null : <ViewerMenu {...props} canDeleteForAll={canDeleteForAll} />;
  return <OwnerMenu {...props} canHide={!me.is_guest} canDeleteForAll={canDeleteForAll} />;
}

function OptionsTrigger({ title }: { title: string }) {
  return (
    <MenuTrigger render={<Button variant="ghost" size="icon" />} aria-label={t("Options for {name}", { name: title })}>
      <EllipsisIcon />
    </MenuTrigger>
  );
}

type Music = Pick<Playlist, "title" | "kind" | "deezer_id">;

/** The "…" button of music that is not one's own. */
function ViewerMenu({ playlist, onGone, isOnPage, canDeleteForAll }: PlaylistMenuProps & { canDeleteForAll: boolean }) {
  const [isAsking, setAsking] = useState(false);
  return (
    <>
      <Menu>
        <OptionsTrigger title={playlist.title} />
        <MenuContent>
          {!isOnPage && <Listen {...playlist} />}
          {canDeleteForAll && <DeleteForAll onClick={() => setAsking(true)} />}
        </MenuContent>
      </Menu>
      {canDeleteForAll && <DeleteForAllDialog playlist={playlist} onGone={onGone} open={isAsking} onOpenChange={setAsking} />}
    </>
  );
}

const DeleteForAll = ({ onClick }: { onClick: () => void }) => (
  <MenuItem destructive onClick={onClick}>
    <Trash2Icon /> {t("Delete for everyone")}
  </MenuItem>
);

function DeleteForAllDialog({ playlist, onGone, ...dialog }: Pick<PlaylistMenuProps, "playlist" | "onGone"> & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { title } = playlist;
  const remove = usePlaylistMutation(
    () => api.deleteForAll(playlist),
    (client) => keep.goneForAll(client, playlist),
  );
  return (
    <ConfirmDialog
      {...dialog}
      title={t("Delete {title} for everyone?", { title })}
      description={t(playlist.kind === "album" ? "The rankings that everyone made of it go. This cannot be undone." : "It leaves Choosy, with the rankings that everyone made of it. This cannot be undone.")}
      confirmLabel={t("Delete for everyone")}
      busy={remove.isPending}
      error={remove.error?.message}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess: () => {
            toast.success(t("{title} is deleted for everyone", { title }));
            dialog.onOpenChange(false);
            onGone?.();
          },
        })
      }
    />
  );
}

const Listen = ({ kind, deezer_id }: Music) => (
  <MenuItem render={<a href={deezerLink(kind, deezer_id)} target="_blank" rel="noreferrer" />} onClick={() => goesToDeezer(kind)}>
    <ExternalLinkIcon /> {t("Listen on Deezer")}
  </MenuItem>
);

/** `canHide`: a guest has no profile to hide it from. */
function OwnerMenu({ playlist, onGone, isOnPage, canHide, canDeleteForAll }: PlaylistMenuProps & { canHide: boolean; canDeleteForAll: boolean }) {
  const [dialog, setDialog] = useState<"edit" | "delete" | "restart" | "skin" | "everyone" | null>(null);
  // A new dialog each time: it must not keep what was typed and left without saving.
  const [openings, setOpenings] = useState(0);
  const edit = () => {
    setOpenings((n) => n + 1);
    setDialog("edit");
  };
  const sync = useSync(playlist.playlist_id);
  const change = useRankingChange(playlist.playlist_id);
  const navigate = useNavigate();
  const startOver = usePlaylistMutation(() => api.importPlaylist(deezerLink(playlist.kind, playlist.deezer_id), true));
  const remove = usePlaylistMutation(
    () => api.deletePlaylist(playlist.playlist_id),
    (client) => keep.gone(client, playlist.playlist_id),
  );

  const duels = plural(playlist.nb_comparisons, "duel");

  return (
    <>
      <Menu>
        <OptionsTrigger title={playlist.title} />
        <MenuContent>
          {!isOnPage && <Listen {...playlist} />}
          {/* The title and the cover of an album are the same for everyone. */}
          {playlist.kind === "playlist" && (
            <MenuItem onClick={edit}>
              <PencilIcon /> {t("Edit")}
            </MenuItem>
          )}
          <MenuItem onClick={sync.run} disabled={sync.isRunning} aria-label={t("Update from Deezer")}>
            <RefreshCwIcon />
            <span>
              {t("Update from Deezer")}
              {/* The tracks of an album do not change. */}
              {playlist.kind === "playlist" && (
                <span className="block text-xs font-normal text-muted-foreground">{t("Last time: {when}", { when: formatDaysAgo(playlist.synced_at) })}</span>
              )}
            </span>
          </MenuItem>
          {recordOf(playlist).record && (
            <MenuItem onClick={() => setDialog("skin")}>
              <PaletteIcon /> {t("Skin of the record")}
            </MenuItem>
          )}
          {canHide && (
            <MenuItem onClick={() => change({ is_hidden: !playlist.is_hidden })}>
              {playlist.is_hidden ? <EyeIcon /> : <EyeOffIcon />} {t(playlist.is_hidden ? "Show on profile" : "Hide from profile")}
            </MenuItem>
          )}
          <MenuItem onClick={() => change({ is_archived: !playlist.is_archived })}>
            {playlist.is_archived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
            <span>
              {t(playlist.is_archived ? "Take out of the archive" : "Archive")}
              {!playlist.is_archived && <span className="block text-xs font-normal text-muted-foreground">{t("No longer suggested, nor in the mix or the final")}</span>}
            </span>
          </MenuItem>
          {playlist.nb_comparisons > 0 && (
            <MenuItem onClick={() => setDialog("restart")}>
              <RotateCcwIcon /> {t("Start over")}
            </MenuItem>
          )}
          <MenuItem destructive onClick={() => setDialog("delete")}>
            <Trash2Icon /> {t("Delete")}
          </MenuItem>
          {canDeleteForAll && <DeleteForAll onClick={() => setDialog("everyone")} />}
        </MenuContent>
      </Menu>

      {sync.report}
      {canDeleteForAll && <DeleteForAllDialog playlist={playlist} onGone={onGone} open={dialog === "everyone"} onOpenChange={(open) => setDialog(open ? "everyone" : null)} />}
      <RecordSkinDialog playlist={playlist} open={dialog === "skin"} onOpenChange={(open) => setDialog(open ? "skin" : null)} />
      <EditDialog
        key={openings}
        playlist={playlist}
        open={dialog === "edit"}
        onOpenChange={(open) => setDialog(open ? "edit" : null)}
      />
      <ConfirmDialog
        open={dialog === "restart"}
        onOpenChange={(open) => setDialog(open ? "restart" : null)}
        title={t("Start {title} over?", { title: playlist.title })}
        description={t(playlist.kind === "album" ? "You lose your ranking of this album, and {duels}. This cannot be undone." : "You lose your ranking of this playlist, and {duels}. This cannot be undone.", { duels })}
        confirmLabel={t("Start over")}
        busy={startOver.isPending}
        error={startOver.error?.message}
        onConfirm={() => startOver.mutate(undefined, { onSuccess: ({ playlist: fresh }) => void navigate(`/playlists/${fresh.playlist_id}`, { replace: true }) })}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title={t("Delete {title}?", { title: playlist.title })}
        description={t(playlist.kind === "album" ? "You lose your ranking of this album, and {duels}. Nothing changes on Deezer." : "You lose your ranking of this playlist, and {duels}. Nothing changes on Deezer.", { duels })}
        confirmLabel={t("Delete")}
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(t("{title} deleted", { title: playlist.title }));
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
  const { data: me } = useMe();
  // A file to send, null for the cover on Deezer, undefined to change nothing.
  const [cover, setCover] = useState<File | null>();
  const preview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);
  const shown = cover === undefined ? playlist.picture_big : (preview ?? playlist.own_picture_big);
  const save = usePlaylistMutation(async () => {
    if (cover) await api.uploadCover(playlist.playlist_id, cover);
    return api.updatePlaylist(playlist.playlist_id, { title: title.trim(), ...(cover === null && { cover_url: null }) });
  }, keep.playlist);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: () => dialog.onOpenChange(false) });
  };
  return (
    <Dialog {...dialog} title={t("Edit playlist")} description={t("Only here: nothing changes on Deezer.")}>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label={t("Title")} name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
        <div className="flex items-center gap-4">
          <Cover src={shown} className="size-24" />
          <div className="flex min-w-0 flex-col items-start gap-2">
            {!me?.is_guest && (
              <input
                type="file"
                aria-label={t("Cover image, 4 MB at most")}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setCover(e.target.files?.[0])}
                className="w-full text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:font-medium file:text-foreground"
              />
            )}
            {shown !== playlist.own_picture_big && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setCover(null)}>
                {t("Use the Deezer cover")}
              </Button>
            )}
          </div>
        </div>
        {save.error && <ErrorText>{save.error.message}</ErrorText>}
        <DialogFooter>
          <Button type="submit" busy={save.isPending} disabled={!title.trim()}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
