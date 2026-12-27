import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Count } from "@/components/count";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, ErrorText } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { api, type ImportIssue, type ImportReport } from "@choosy/shared/api";
import { exact, tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { deezerLink } from "@choosy/shared/kinds";
import { deezerProfileQuery, keep, meQuery, usePlaylistMutation, useMe } from "@choosy/shared/queries";

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Already pasted elsewhere. */
  pasted?: string;
}

/**
 * Link of an album or a playlist → (already there? replace or open it) → playlist, or a report when tracks are missing.
 * Link of a profile → the page where one picks among what it holds.
 */
export function ImportDialog({ open, onOpenChange, pasted = "" }: ImportDialogProps) {
  const [link, setLink] = useState(pasted);
  const [report, setReport] = useState<ImportReport | null>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const { data: me } = useMe();
  const [isOpening, setIsOpening] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  /** What the link leads to, once it is an album or a playlist. */
  const [target, setTarget] = useState("");
  const run = usePlaylistMutation(
    ({ link, overwrite }: { link: string; overwrite: boolean }) => api.importPlaylist(link, overwrite),
    (client, { playlist }) => keep.playlist(client, playlist),
  );

  const close = () => onOpenChange(false);
  const openPlaylist = (id: number) => {
    close();
    void navigate(`/playlists/${id}`);
  };

  const openProfile = () => {
    close();
    void navigate("/import");
  };

  const submit = (link: string, overwrite: boolean) =>
    run.mutate({ link, overwrite }, {
      onSuccess: (result) => {
        if (result.status === "imported" && result.skipped.length + result.without_preview.length === 0) {
          toast.success(t("{title} is ready to rank", { title: result.playlist.title }));
          openPlaylist(result.playlist.playlist_id);
        } else {
          setReport(result);
        }
      },
    });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    run.reset();
    setRefusal(undefined);
    setIsOpening(true);
    try {
      const { kind, deezer_id } = await api.openDeezerLink(link.trim());
      if (kind === "profile") {
        const profile = await api.chooseDeezerProfile(deezer_id);
        client.setQueryData(deezerProfileQuery.queryKey, profile);
        client.setQueryData(meQuery.queryKey, (me) => me && { ...me, deezer_profile_id: deezer_id });
        openProfile();
      } else {
        setTarget(deezerLink(kind, deezer_id));
        submit(deezerLink(kind, deezer_id), false);
      }
    } catch (error) {
      setRefusal((error as Error).message);
    } finally {
      setIsOpening(false);
    }
  };

  const common = { open, onOpenChange };

  if (report?.status === "exists") {
    const { playlist } = report;
    const isAlbum = playlist.kind === "album";
    return (
      <Dialog
        {...common}
        title={isAlbum ? t("You already have this album") : t("You already have this playlist")}
        description={isAlbum ? t("Starting over erases its ranking.") : t("Starting over erases its ranking. To get the latest tracks and keep it, open it and update.")}
      >
        <div className="flex items-center gap-4 rounded-2xl bg-foreground/5 p-3">
          <Cover src={playlist.picture_med} className="size-16" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{playlist.title}</p>
            <p className="text-sm text-muted-foreground">
              {t("{tracks}, {duels} played", { tracks: <Count n={playlist.nb_tracks} one="track" />, duels: <Count n={playlist.nb_comparisons} one="duel" /> })}
            </p>
          </div>
        </div>
        {run.error && <ErrorText>{run.error.message}</ErrorText>}
        <DialogFooter>
          <Button variant="destructive" onClick={() => submit(target, true)} busy={run.isPending}>
            {t("Start over")}
          </Button>
          <Button onClick={() => openPlaylist(playlist.playlist_id)} disabled={run.isPending}>
            {t("Open it")}
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }

  if (report) {
    return (
      <Dialog {...common} title={t("{title} is ready", { title: report.playlist.title })} description={tn(report.playlist.nb_tracks, "{n} track imported.", "{n} tracks imported.", {}, exact)}>
        <IssueList title={t("Left out")} issues={report.skipped} />
        <IssueList title={t("Imported without a preview")} issues={report.without_preview} />
        <DialogFooter>
          <Button onClick={() => openPlaylist(report.playlist.playlist_id)}>{report.playlist.kind === "album" ? t("Open the album") : t("Open the playlist")}</Button>
        </DialogFooter>
      </Dialog>
    );
  }

  return (
    <Dialog {...common} title={t("Import from Deezer")} description={t("Paste the link of your profile to pick among your albums and playlists, or the link of one album or public playlist.")}>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-5">
        <Field
          label={t("Deezer link")}
          name="link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.deezer.com/profile/…" // not shown
          error={refusal ?? run.error?.message}
          autoComplete="off"
          autoFocus
          required
        />
        <DialogFooter>
          {me?.deezer_profile_id != null && (
            <Button variant="secondary" onClick={openProfile} disabled={isOpening || run.isPending}>
              {t("Pick from my profile")}
            </Button>
          )}
          <Button type="submit" busy={isOpening || run.isPending} disabled={!link.trim()}>
            {t("Import")}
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
