import { useState } from "react";
import { toast } from "sonner";
import { TrackRow } from "@/components/media";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { api, type SyncedTrack, type SyncReport } from "@choosy/shared/api";
import { keep, usePlaylistMutation } from "@choosy/shared/queries";

/** Takes the latest tracks from Deezer, then shows what changed in `report`. The ranking is kept. */
export function useSync(playlistId: number) {
  const [report, setReport] = useState<SyncReport | null>(null);
  const [open, setOpen] = useState(false);
  const sync = usePlaylistMutation(
    () => api.syncPlaylist(playlistId),
    (client, { playlist }) => keep.newTracks(client, playlist),
  );

  const run = () => {
    // The menu that asked for it is closed: this says that it is running.
    const id = toast.loading("Updating from Deezer…");
    sync.mutate(undefined, {
      onSuccess: (result) => {
        if (result.added.length + result.returned.length + result.gone.length === 0) {
          toast.success("Already up to date", { id });
          return;
        }
        toast.dismiss(id);
        setReport(result);
        setOpen(true);
      },
      onError: (error) => toast.error(error.message, { id }),
    });
  };

  return {
    run,
    isRunning: sync.isPending,
    report: (
      <Dialog open={open} onOpenChange={setOpen} title="Updated from Deezer">
        {report && (
          <>
            <TrackGroup title="New" tracks={report.added} />
            <TrackGroup title="Back, with their rating" tracks={report.returned} />
            <TrackGroup title="No longer on Deezer" tracks={report.gone} />
          </>
        )}
        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </DialogFooter>
      </Dialog>
    ),
  };
}

function TrackGroup({ title, tracks }: { title: string; tracks: SyncedTrack[] }) {
  if (tracks.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 font-sans text-sm font-semibold tracking-normal">
        {title} <span className="text-muted-foreground">({tracks.length})</span>
      </h3>
      <ul className="max-h-52 space-y-2 overflow-y-auto">
        {tracks.map((track) => (
          <TrackRow key={track.track_id} track={track} detail={track.artist} />
        ))}
      </ul>
    </section>
  );
}
