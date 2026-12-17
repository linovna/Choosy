import { Cover } from "@/components/cover";
import { Equalizer, PreviewButton } from "@/components/media";
import type { AlbumRanking } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { usePreview } from "@/lib/player";

/** The tracks of an album as everyone ranks them, with what the figures mean. */
export function CommonRanking({ album }: { album: AlbumRanking }) {
  const rated = album.tracks.filter((row) => row.score !== null);
  return (
    <>
      {rated.length === 0 && (
        <p className="mb-4 text-sm text-muted-foreground">
          The common ranking appears once {album.people_needed === 1 ? "someone has" : `${album.people_needed} people have`} ranked this album.
        </p>
      )}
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

function Row({ row: { track, score }, rank }: { row: AlbumRanking["tracks"][number]; rank: number | null }) {
  const { status } = usePreview(track.track_id);
  const playing = status === "playing";
  return (
    <li
      className={cn(
        "group grid grid-cols-[1.75rem_3rem_minmax(0,1fr)_3rem] items-center gap-x-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-foreground/5 sm:grid-cols-[2rem_3rem_minmax(0,1fr)_minmax(0,1fr)_3rem] sm:gap-x-4 sm:px-3",
        status !== "idle" && "bg-foreground/5",
      )}
    >
      <span
        className={cn(
          "flex items-center justify-end text-sm text-muted-foreground tabular-nums",
          rank !== null && rank <= 3 && "font-display text-2xl leading-none font-extrabold text-foreground",
          rank === 1 && "text-primary-text",
        )}
      >
        {playing ? <Equalizer className="text-primary-text" /> : (rank ?? "–")}
      </span>
      <div className="relative">
        <Cover src={thumbnail(track.cover_url)} className="size-12 rounded-lg" />
        <PreviewButton
          trackId={track.track_id}
          title={track.title}
          className={cn(
            "absolute inset-0 m-auto transition-opacity",
            status === "idle" && "pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100",
          )}
        />
      </div>
      <div className="min-w-0">
        <p className={cn("truncate font-medium", playing && "text-primary-text")} title={track.title}>
          {track.title}
        </p>
        <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
      </div>
      <div className={cn("h-1.5 overflow-hidden rounded-full max-sm:hidden", score !== null && "bg-foreground/10")} aria-hidden>
        {score !== null && <div className="h-full rounded-full bg-foreground/60" style={{ width: `${score * 100}%` }} />}
      </div>
      <span className="text-right font-semibold tabular-nums">{score === null ? "–" : `${Math.round(score * 100)}%`}</span>
    </li>
  );
}
