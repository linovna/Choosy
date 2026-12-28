import { useQuery } from "@tanstack/react-query";
import { Disc3Icon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Cover } from "@/components/cover";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { RecordDisc } from "@/components/ranking-badge";
import { RecordSkinDialog } from "@/components/record-skin-dialog";
import { Mat, METALS, RecordFrames, WALL_GRID } from "@/components/record-frames";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist, RecordName } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { playlistsQuery, skinsQuery, useMe } from "@choosy/shared/queries";
import { duelsLeft, recordOf } from "@choosy/shared/ranking";
import { goalOf } from "@choosy/shared/record-names";

/** One's own records on the wall, and the next one to hang. */
export function RecordWall() {
  const { data: playlists, error, refetch } = useQuery(playlistsQuery);
  const { data: skins, isError: skinsFailed } = useQuery(skinsQuery);
  const { data: me } = useMe();
  const [dressing, setDressing] = useState<number | null>(null);
  // Read from the list, which the choice updates.
  const dressed = playlists?.find((p) => p.playlist_id === dressing);
  if (error && !playlists) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!playlists || (!skins && !skinsFailed))
    return (
      <div className={WALL_GRID} aria-label={t("Loading")}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="aspect-4/5 rounded-2xl" />
        ))}
      </div>
    );

  const latest = [...playlists].sort((a, b) => (b.last_duel_at ?? "").localeCompare(a.last_duel_at ?? ""));
  // A single one, the closest: a list of what is missing would look like falling behind.
  const [next] = playlists
    .filter((p) => p.role !== "viewer" && p.nb_tracks >= 2 && recordOf(p).next)
    .sort((a, b) => duelsLeft(a) - duelsLeft(b));

  if (!next && !playlists.some((p) => recordOf(p).record))
    return (
      <EmptyState icon={<Disc3Icon />} title={t("Your wall is waiting")} action={<Link to="/" className={buttonVariants({ variant: "secondary" })}>{t("Pick albums")}</Link>}>
        {t("Rank an album, and its gold record hangs here.")}
      </EmptyState>
    );
  return (
    <RecordFrames
      label={t("Your records")}
      playlists={latest}
      worn={me?.record_skin}
      found={(skins ?? []).filter((skin) => skin.is_earned).map((skin) => skin.name)}
      onDress={(playlist) => setDressing(playlist.playlist_id)}
    >
      {next && <NextRecord playlist={next} record={recordOf(next).next!.name} />}
      {dressed && <RecordSkinDialog playlist={dressed} open={dressing !== null} onOpenChange={(open) => !open && setDressing(null)} />}
    </RecordFrames>
  );
}

/** An empty place on the wall: it invites, and says how close it is. */
function NextRecord({ playlist, record }: { playlist: Playlist; record: RecordName }) {
  return (
    <li className="group relative rounded-2xl border-2 border-dashed border-border p-0.75 transition-colors focus-within:border-foreground/40 hover:border-foreground/40">
      <Mat>
        <RecordDisc record={record} ranking={playlist.playlist_id} className="m-auto aspect-square w-3/4 opacity-15 brightness-0 invert" />
        <div className="flex items-center gap-2 p-2 sm:gap-2 sm:p-2">
          <Cover src={thumbnail(playlist.picture_big ?? playlist.picture_med)} className="size-8 shrink-0 rounded sm:size-10" />
          <div className="min-w-0">
            <Link
              to={`/playlists/${playlist.playlist_id}/duel`}
              viewTransition
              state={{ from: "/collection/records" }}
              className="block truncate text-sm font-semibold after:absolute after:-inset-96"
            >
              {playlist.title}
            </Link>
            <p className="text-xs text-muted-foreground">
              {t("{duels} to {record}", { duels: plural(duelsLeft(playlist), "duel"), record: <span className={cn("font-semibold", METALS[record])}>{goalOf(record)}</span> })}
            </p>
          </div>
        </div>
      </Mat>
    </li>
  );
}
