import { useQuery } from "@tanstack/react-query";
import { DiscIcon } from "lucide-react";
import { Link, useParams } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Count } from "@/components/count";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback";
import { FriendFaces } from "@/components/friend-faces";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { Equalizer, PreviewButton } from "@/components/media";
import { Podium } from "@/components/podium";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, type AlbumRanking } from "@/lib/api";
import { cn } from "@/lib/cn";
import { usePreview } from "@/lib/player";
import { albumQuery } from "@/lib/queries";
import { useMyAlbum } from "@/lib/use-my-album";

/** How everyone ranks the tracks of an album. */
export function AlbumPage() {
  const id = Number(useParams().albumId);
  const { data: album, error, refetch } = useQuery(albumQuery(id));

  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        icon={<DiscIcon />}
        title="No ranking to show"
        action={
          <Link to="/albums" className={buttonVariants()}>
            Search an album
          </Link>
        }
      >
        Nobody shows a ranking of this album yet.
      </EmptyState>
    );
  }
  if (error && !album) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!album) return <AlbumSkeleton />;

  const rated = album.tracks.filter((row) => row.score !== null);
  return (
    <>
      <title>{`${album.title}, by everyone · Choosy`}</title>
      <Header album={album} />
      {rated.length === 0 && (
        <p className="mb-8 text-muted-foreground">
          The common ranking appears once {album.people_needed === 1 ? "someone has" : `${album.people_needed} people have`} ranked this album.
        </p>
      )}
      {rated.length >= 3 && <Podium kind="album" tracks={rated.slice(0, 3)} />}
      <section aria-label="Tracks">
        {rated.length > 0 && (
          <p className="mb-3 text-sm text-muted-foreground">80% means preferred to 80% of the other tracks, on average.</p>
        )}
        <ol>
          {album.tracks.map((row, i) => (
            <Row key={row.track.track_id} row={row} rank={row.score === null ? null : i + 1} />
          ))}
        </ol>
      </section>
    </>
  );
}

function Header({ album }: { album: AlbumRanking }) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  return (
    <header className="relative isolate pt-6 pb-8">
      <div className="pointer-events-none absolute inset-x-[-50vw] -top-8 -bottom-10 -z-10 overflow-hidden mask-b-from-20%" aria-hidden>
        <Halo src={album.picture_med} opacity={0.25} className="scale-150 blur-[100px] saturate-150" />
      </div>
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
        <Cover src={album.picture_big ?? album.picture_med} className="w-48 shadow-2xl sm:w-56" />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl leading-[1.05] wrap-break-word sm:text-5xl xl:text-6xl">{album.title}</h1>
          <p className="mt-2 text-xl font-semibold wrap-break-word text-muted-foreground">
            {[album.artist, album.release_date?.slice(0, 4)].filter(Boolean).join(", ")}
          </p>
          <p className="mt-3 text-muted-foreground">
            {album.nb_people > 0 ? (
              <>
                Ranked by <Count n={album.nb_people} one="person" many="people" />
              </>
            ) : (
              "No public ranking yet"
            )}
          </p>
          <FriendFaces kind="album" deezerId={album.album_id} className="mt-4 justify-center sm:justify-start" />
          <div className="mt-6 flex justify-center sm:justify-start">
            {mine ? (
              <Link to={`/playlists/${mine.playlist_id}`} className={buttonVariants({ size: "lg" })}>
                Your ranking
              </Link>
            ) : (
              <Button size="lg" onClick={start} busy={isStarting}>
                <DuelIcon className="size-7" /> Rank this album
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Row({ row: { track, score }, rank }: { row: AlbumRanking["tracks"][number]; rank: number | null }) {
  const { status } = usePreview(track.track_id);
  const playing = status === "playing";
  return (
    <li
      className={cn(
        "grid grid-cols-[1.75rem_2.25rem_minmax(0,1fr)_3rem] items-center gap-x-3 rounded-xl px-2 py-2 transition-colors hover:bg-foreground/5 sm:grid-cols-[2rem_2.25rem_minmax(0,1fr)_minmax(0,1fr)_3rem] sm:gap-x-4 sm:px-3",
        status !== "idle" && "bg-foreground/5",
      )}
    >
      <span className="flex justify-end text-sm text-muted-foreground tabular-nums">
        {playing ? <Equalizer className="text-primary-text" /> : (rank ?? "–")}
      </span>
      <PreviewButton trackId={track.track_id} title={track.title} />
      <p className={cn("truncate font-medium", playing && "text-primary-text")} title={track.title}>
        {track.title}
      </p>
      <div className={cn("h-1.5 overflow-hidden rounded-full max-sm:hidden", score !== null && "bg-foreground/10")} aria-hidden>
        {score !== null && <div className="h-full rounded-full bg-foreground/60" style={{ width: `${score * 100}%` }} />}
      </div>
      <span className="text-right font-semibold tabular-nums">{score === null ? "–" : `${Math.round(score * 100)}%`}</span>
    </li>
  );
}

function AlbumSkeleton() {
  return (
    <div aria-label="Loading">
      <div className="flex flex-col items-center gap-8 pt-6 pb-8 sm:flex-row sm:items-end">
        <Skeleton className="size-48 sm:size-56" />
        <div className="w-full flex-1 space-y-4">
          <Skeleton className="h-12 w-2/3 rounded-2xl" />
          <Skeleton className="h-4 w-1/3 rounded-full" />
        </div>
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="mb-2 h-12" />
      ))}
    </div>
  );
}
