import { HowWord, MATHS_PATH } from "@/components/how-link";
import { Halo } from "@/components/halo";
import { PreviewButton } from "@/components/media";
import { PopularityDots } from "@/components/popularity";
import type { AlbumRanking } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { usePreview } from "@/lib/player";
import { formatMark, popularityOf, rarityOf } from "@/lib/ranking";

/**
 * The one, two or three tracks of an album that everyone puts far above the others, in its colours. They share one banner
 * and the same size: nobody is the second of a tribute.
 */
export function Favourites({ album }: { album: AlbumRanking }) {
  const favourites = album.tracks.slice(0, album.nb_favourites);
  if (favourites.length === 0) return null;
  const alone = favourites.length === 1;
  return (
    <section aria-label={alone ? "Everyone's favourite" : "Everyone's favourites"} className="relative isolate mt-3 mb-6 overflow-hidden rounded-3xl bg-card p-5 md:p-6">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <Halo src={thumbnail(album.picture_med)} opacity={0.4} className="scale-150 saturate-150" />
      </div>
      <p className="text-sm font-medium text-foreground/90" aria-hidden>
        {alone ? "Everyone's favourite" : "Everyone's favourites"}
      </p>
      <ol className={cn("mt-4 grid gap-x-8 gap-y-5", favourites.length === 2 && "md:grid-cols-2", favourites.length === 3 && "xl:grid-cols-3")}>
        {favourites.map((row) => (
          <Favourite key={row.track.track_id} row={row} alone={alone} />
        ))}
      </ol>
      {album.one_in !== null && (
        <p className="mt-4 text-sm text-foreground/90">
          <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(album.one_in, "album")}</HowWord>
        </p>
      )}
    </section>
  );
}

/** The button on the left of the whole, so that the title, the mark and its dots start from the same line. */
function Favourite({ row: { track, score }, alone }: { row: AlbumRanking["tracks"][number]; alone: boolean }) {
  const { status } = usePreview(track.track_id);
  const mark = popularityOf(score ?? 0);
  return (
    <li className="flex min-w-0 items-center gap-4">
      <PreviewButton trackId={track.track_id} title={track.title} size="lg" className="shrink-0" />
      <div className="min-w-0">
        <p
          className={cn("truncate font-semibold", alone ? "text-lg md:text-xl" : "text-base md:text-lg", status === "playing" && "text-primary-text")}
          data-tip={track.title}
        >
          {track.title}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className={cn("font-display leading-none font-extrabold tracking-tight tabular-nums", alone ? "text-5xl md:text-6xl" : "text-4xl md:text-5xl")}>
            {formatMark(mark)}
            <span className="sr-only"> out of 10</span>
          </p>
          <PopularityDots mark={mark} className={cn("shrink-0", alone ? "h-3 md:h-3.5" : "h-2.5 md:h-3")} />
        </div>
      </div>
    </li>
  );
}
