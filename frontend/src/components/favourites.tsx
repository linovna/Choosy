import { HowWord, MATHS_PATH } from "@/components/how-link";
import { Halo } from "@/components/halo";
import { PreviewButton } from "@/components/media";
import { PopularityDots } from "@/components/popularity";
import type { AlbumRanking } from "@/lib/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@/lib/cover-size";
import { usePreview } from "@/lib/player";
import { rarityOf } from "@/lib/ranking";

/**
 * The one, two or three tracks of an album that everyone puts far above the others, in its colours. They share one banner
 * and the same size: nobody is the second of a tribute.
 */
export function Favourites({ album }: { album: AlbumRanking }) {
  const favourites = album.tracks.slice(0, album.nb_favourites);
  if (favourites.length === 0) return null;
  const alone = favourites.length === 1;
  return (
    <section aria-label={alone ? "Everyone's favourite" : "Everyone's favourites"} className="relative isolate mt-3 mb-6 overflow-hidden rounded-3xl bg-card p-5 sm:p-7">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <Halo src={thumbnail(album.picture_med)} opacity={0.4} className="scale-150 saturate-150" />
      </div>
      <p className="text-sm font-medium text-foreground/90" aria-hidden>
        {alone ? "Everyone's favourite" : "Everyone's favourites"}
      </p>
      <ol className={cn("mt-4 grid gap-x-8 gap-y-6 sm:mt-5", favourites.length === 2 && "sm:grid-cols-2", favourites.length === 3 && "lg:grid-cols-3")}>
        {favourites.map((row) => (
          <Favourite key={row.track.track_id} row={row} alone={alone} />
        ))}
      </ol>
      {album.one_in !== null && (
        <p className="mt-5 text-sm text-foreground/90">
          <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(album.one_in, "album")}</HowWord>
        </p>
      )}
    </section>
  );
}

function Favourite({ row: { track, score }, alone }: { row: AlbumRanking["tracks"][number]; alone: boolean }) {
  const { status } = usePreview(track.track_id);
  const mark = (score ?? 0) * 10;
  return (
    <li className="flex min-w-0 items-end justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3">
          <PreviewButton trackId={track.track_id} title={track.title} className="shrink-0" />
          <p
            className={cn("line-clamp-2 font-display leading-[1.1] font-extrabold tracking-tight wrap-break-word", alone ? "text-2xl sm:text-4xl" : "text-xl", status === "playing" && "text-primary-text")}
            data-tip={track.title}
          >
            {track.title}
          </p>
        </div>
        <PopularityDots mark={mark} className={cn("mt-4", alone ? "h-3.5 sm:h-4.5" : "h-3")} />
      </div>
      <p className={cn("shrink-0 font-display leading-[0.74] font-extrabold tracking-tighter tabular-nums", alone ? "text-7xl sm:text-9xl" : "text-6xl")}>
        {mark.toFixed(1)}
        <span className="sr-only"> out of 10</span>
      </p>
    </li>
  );
}
