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
    <section aria-label={alone ? "Everyone's favourite" : "Everyone's favourites"} className="relative isolate mt-3 mb-6 overflow-hidden rounded-3xl bg-card p-5 md:p-7">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <Halo src={thumbnail(album.picture_med)} opacity={0.4} className="scale-150 saturate-150" />
      </div>
      <p className="text-sm font-medium text-foreground/90" aria-hidden>
        {alone ? "Everyone's favourite" : "Everyone's favourites"}
      </p>
      <ol className={cn("mt-4 grid gap-x-8 gap-y-6 md:mt-6", favourites.length === 2 && "md:grid-cols-2", favourites.length === 3 && "md:grid-cols-3")}>
        {favourites.map((row) => (
          <Favourite key={row.track.track_id} row={row} alone={alone} />
        ))}
      </ol>
      {album.one_in !== null && (
        <p className="mt-5 text-sm text-foreground/90 md:mt-6">
          <HowWord to={`${MATHS_PATH}#standout`}>{rarityOf(album.one_in, "album")}</HowWord>
        </p>
      )}
    </section>
  );
}

/**
 * On a phone, the mark ends the line of its track, as in the list. On a wide screen it would end up next to another track, or
 * far from its own: it comes first, on the left. Above the title when there are several, which lines up the marks and the
 * dots however long the titles are.
 */
function Favourite({ row: { track, score }, alone }: { row: AlbumRanking["tracks"][number]; alone: boolean }) {
  const { status } = usePreview(track.track_id);
  const mark = (score ?? 0) * 10;
  return (
    <li
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 [grid-template-areas:'title_mark''dots_mark']",
        alone
          ? "md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-9 md:[grid-template-areas:'mark_title''mark_dots']"
          : "md:grid-cols-1 md:content-start md:[grid-template-areas:'mark''dots''title']",
      )}
    >
      <div className={cn("flex min-w-0 items-center gap-3 [grid-area:title]", alone ? "md:self-end" : "md:items-start")}>
        <PreviewButton trackId={track.track_id} title={track.title} className="shrink-0" />
        <p
          className={cn(
            "line-clamp-2 font-display leading-[1.15] font-extrabold tracking-tight wrap-break-word",
            alone ? "text-2xl md:text-4xl" : "text-xl md:pt-1.5",
            status === "playing" && "text-primary-text",
          )}
          data-tip={track.title}
        >
          {track.title}
        </p>
      </div>
      <PopularityDots mark={mark} className={cn("[grid-area:dots]", alone ? "h-3.5 md:h-4.5 md:self-start" : "h-3 md:h-3.5")} />
      <p
        className={cn(
          "font-display leading-[0.74] font-extrabold tracking-tighter tabular-nums [grid-area:mark]",
          alone ? "text-7xl md:text-9xl" : "text-6xl md:text-8xl",
        )}
      >
        {mark.toFixed(1)}
        <span className="sr-only"> out of 10</span>
      </p>
    </li>
  );
}
