import { Cover } from "@/components/cover";
import { PreviewButton } from "@/components/media";
import type { Playlist, Track } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";

/** Small: the list under it says the rest. The tracks of an album share the cover of the header, so it is not repeated. */
export function Podium({ kind, tracks }: { kind: Playlist["kind"]; tracks: { track: Track }[] }) {
  return (
    <section aria-label="Top 3" className="mx-auto mb-8 grid max-w-xl grid-cols-3 items-end gap-2">
      {tracks.map(({ track }, i) => (
        <article
          key={track.track_id}
          // Read in order 1, 2, 3; drawn as a podium, the winner in the middle.
          className={cn("flex min-w-0 flex-col items-center text-center", ["order-2", "order-1", "order-3"][i])}
        >
          {kind === "album" ? (
            <PreviewButton trackId={track.track_id} title={track.title} />
          ) : (
            <div className="relative">
              <Cover src={thumbnail(track.cover_url)} className="size-16 rounded-xl" />
              <PreviewButton trackId={track.track_id} title={track.title} className="absolute inset-0 m-auto" />
            </div>
          )}
          <p className="mt-2 line-clamp-2 w-full text-sm leading-tight font-semibold" title={track.title}>
            {track.title}
          </p>
          {kind === "playlist" && <p className="w-full truncate text-xs text-muted-foreground">{track.artist}</p>}
          <p
            className={cn(
              "mt-2 grid w-full place-items-center rounded-t-xl font-display font-extrabold",
              ["h-14 bg-primary text-2xl text-primary-foreground", "h-10 bg-elevated text-lg", "h-7 bg-elevated"][i],
            )}
          >
            {i + 1}
          </p>
        </article>
      ))}
    </section>
  );
}
