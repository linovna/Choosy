import { RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { TrackRow } from "@/components/media";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { api, type SyncedTrack, type SyncReport } from "@/lib/api";
import { keep, usePlaylistMutation } from "@/lib/queries";

/** Takes the latest tracks from Deezer, then shows what changed. The ranking is kept. */
export function SyncButton({ playlistId }: { playlistId: number }) {
  const [report, setReport] = useState<SyncReport | null>(null);
  const [open, setOpen] = useState(false);
  const sync = usePlaylistMutation(
    () => api.syncPlaylist(playlistId),
    (client, { playlist }) => keep.newTracks(client, playlist),
  );

  const run = () =>
    sync.mutate(undefined, {
      onSuccess: (result) => {
        if (result.added.length + result.returned.length + result.gone.length === 0) {
          toast.success("Already up to date");
          return;
        }
        setReport(result);
        setOpen(true);
      },
      onError: (error) => toast.error(error.message),
    });

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={run}
        disabled={sync.isPending}
        focusableWhenDisabled
        aria-busy={sync.isPending || undefined}
        aria-label="Update from Deezer"
        title="Update from Deezer"
      >
        <RefreshCwIcon className={sync.isPending ? "animate-spin" : undefined} />
      </Button>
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
    </>
  );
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
