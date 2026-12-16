import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type ImportIssue, type ImportReport } from "@/lib/api";
import { exact, plural } from "@/lib/format";
import { keep, usePlaylistMutation } from "@/lib/queries";

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Link → (already there? replace or open it) → playlist, or a report when tracks are missing. */
export function ImportDialog({ open, onOpenChange }: ImportDialogProps) {
  const [link, setLink] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const navigate = useNavigate();
  const run = usePlaylistMutation(
    (overwrite: boolean) => api.importPlaylist(link.trim(), overwrite),
    (client, { playlist }) => keep.playlist(client, playlist),
  );

  const close = () => onOpenChange(false);
  const openPlaylist = (id: number) => {
    close();
    void navigate(`/playlists/${id}`);
  };

  const submit = (overwrite: boolean) =>
    run.mutate(overwrite, {
      onSuccess: (result) => {
        if (result.status === "imported" && result.skipped.length + result.without_preview.length === 0) {
          toast.success(`${result.playlist.title} is ready to rank`);
          openPlaylist(result.playlist.playlist_id);
        } else {
          setReport(result);
        }
      },
    });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(false);
  };

  const common = { open, onOpenChange };

  if (report?.status === "exists") {
    const { playlist } = report;
    return (
      <Dialog {...common} title={`You already have this ${playlist.kind}`} description={`Starting over erases its ranking${playlist.nb_members > 0 ? " for everyone" : ""}.${playlist.kind === "playlist" ? " To get the latest tracks and keep it, open it and update." : ""}`}>
        <div className="flex items-center gap-4 rounded-2xl bg-foreground/5 p-3">
          <Cover src={playlist.picture_med} className="size-16" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{playlist.title}</p>
            <p className="text-sm text-muted-foreground">
              <Count n={playlist.nb_tracks} one="track" />, <Count n={playlist.nb_comparisons} one="duel" /> played
            </p>
          </div>
        </div>
        {run.error && <ErrorText>{run.error.message}</ErrorText>}
        <DialogFooter>
          <Button variant="destructive" onClick={() => submit(true)} busy={run.isPending}>
            Start over
          </Button>
          <Button onClick={() => openPlaylist(playlist.playlist_id)} disabled={run.isPending}>
            Open it
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }

  if (report) {
    return (
      <Dialog {...common} title={`${report.playlist.title} is ready`} description={`${plural(report.playlist.nb_tracks, "track", "tracks", exact)} imported.`}>
        <IssueList title="Left out" issues={report.skipped} />
        <IssueList title="Imported without a preview" issues={report.without_preview} />
        <DialogFooter>
          <Button onClick={() => openPlaylist(report.playlist.playlist_id)}>Open the {report.playlist.kind}</Button>
        </DialogFooter>
      </Dialog>
    );
  }

  return (
    <Dialog {...common} title="Import from Deezer" description="Copy the link of an album or a public playlist.">
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field
          label="Deezer link"
          name="link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.deezer.com/album/…"
          error={run.error?.message}
          autoComplete="off"
          autoFocus
          required
        />
        <DialogFooter>
          <Button type="submit" busy={run.isPending} disabled={!link.trim()}>
            Import
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function IssueList({ title, issues }: { title: string; issues: ImportIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 font-sans text-sm font-semibold tracking-normal">
        {title} <span className="text-muted-foreground">({issues.length})</span>
      </h3>
      <ul className="max-h-44 divide-y overflow-y-auto rounded-2xl bg-foreground/5 px-4 text-sm">
        {issues.map((issue, i) => (
          <li key={i} className="py-2.5">
            <p className="truncate font-medium">
              {issue.title} <span className="font-normal text-muted-foreground">{issue.artist}</span>
            </p>
            <p className="text-muted-foreground">{issue.reason}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
