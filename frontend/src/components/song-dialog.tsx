import { goesToDeezer } from "@choosy/shared/queries";
import { useQueries } from "@tanstack/react-query";
import { ExternalLinkIcon, UsersIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { Subject } from "@/components/compare";
import { Cover } from "@/components/cover";
import { PreviewButton } from "@/components/media";
import { buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Track } from "@choosy/shared/api";
import { thumbnail } from "@choosy/shared/cover-size";
import { nth } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { usePreference } from "@/lib/preferences";
import { placesOf, songsQuery, useVersions, type Song } from "@choosy/shared/versions";

/** Each ranking is one request, unless it was already looked at. */
const MOST = 12;

interface SongDialogProps {
  subject: Subject;
  /** The song that was chosen, if one was. */
  row: { track: Track } | null;
  /** What its duels say. */
  told?: string;
  onClose: () => void;
}

/** One song: the place that each of us gives it, and where to hear the whole of it. */
export function SongDialog({ subject, row, told, onClose }: SongDialogProps) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()} title={row?.track.title ?? ""} description={row?.track.artist}>
      {row && (
        <>
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Cover src={thumbnail(row.track.cover_url)} className="size-20" />
              <PreviewButton trackId={row.track.track_id} title={row.track.title} className="absolute inset-0 m-auto" />
            </div>
            {told && <p className="text-sm text-muted-foreground">{told}</p>}
          </div>
          <Places subject={subject} trackId={row.track.track_id} />
          <a href={`https://www.deezer.com/track/${row.track.track_id}`} target="_blank" rel="noreferrer" onClick={() => goesToDeezer("track")} className={buttonVariants({ variant: "secondary" })}>
            <ExternalLinkIcon /> {t("Listen on Deezer")}
          </a>
        </>
      )}
    </Dialog>
  );
}

/** Nothing when I am the only one to rank it: the list says it already. */
function Places({ subject: { music, mine, theirs }, trackId }: { subject: Subject; trackId: number }) {
  const showRatings = usePreference("showRatings");
  const versions = useVersions(music, mine, theirs)
    .filter((v) => !v.isUnranked && !v.toReveal)
    .slice(0, MOST);
  const answers = useQueries({ queries: versions.map((v) => songsQuery(v)) });
  const known = versions.flatMap((version, i) => {
    const songs = (answers[i]?.data as Song[] | undefined) ?? [];
    const place = placesOf(songs).get(trackId);
    return place ? [{ ...version, place, figure: songs.find((song) => song.track.track_id === trackId)!.figure }] : [];
  });
  if (known.length < 2) return null;
  return (
    <ul aria-label={t("Its place in each ranking")} className="-mx-3 max-h-64 overflow-y-auto px-3">
      {known.map(({ key, name, people, place, figure }) => (
        <li key={key} className="flex items-center gap-3 py-1.5">
          {people.length === 1 ? (
            <Avatar person={people[0]!} />
          ) : (
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-elevated">
              <UsersIcon className="size-4" aria-hidden />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
          {showRatings && <span className="text-sm text-muted-foreground tabular-nums">{figure}</span>}
          <span className="w-12 text-right font-semibold tabular-nums">{nth(place)}</span>
        </li>
      ))}
    </ul>
  );
}
