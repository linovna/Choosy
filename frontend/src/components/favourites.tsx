import type { ReactNode } from "react";
import { PauseIcon, PlayIcon, TriangleAlertIcon } from "lucide-react";
import { Halo } from "@/components/halo";
import { Equalizer } from "@/components/media";
import { PopularityDots } from "@/components/popularity";
import type { AlbumRanking, Track } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { thumbnail } from "@choosy/shared/cover-size";
import { player, usePreview } from "@/lib/player";
import { t } from "@choosy/shared/i18n";
import { formatMark, popularityOf } from "@choosy/shared/ranking";

/**
 * The one, two or three tracks of an album that everyone puts far above the others, in its colours. They share one banner
 * and the same size: nobody is the second of a tribute.
 */
export function Favourites({ album, movedOf }: { album: AlbumRanking; /** How far one is from its place in another ranking. */ movedOf?: (trackId: number) => ReactNode }) {
  const favourites = album.tracks.slice(0, album.nb_favourites);
  const [first] = favourites;
  if (!first) return null;
  const alone = favourites.length === 1;
  const title = alone ? t("Everyone's favourite") : t("Everyone's favourites");
  return (
    <section aria-label={title} className="relative isolate mt-3 mb-6 overflow-hidden rounded-3xl bg-card p-5 md:p-7">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <Halo src={thumbnail(album.picture_med)} opacity={0.4} className="scale-150 saturate-150" />
      </div>
      <p className="text-sm font-medium text-foreground/90" aria-hidden>
        {title}
      </p>
      {alone ? (
        <OnlyFavourite row={first} moved={movedOf?.(first.track.track_id)} />
      ) : (
        <ol className={cn("mt-4 grid gap-x-8 gap-y-5", favourites.length === 2 ? "md:grid-cols-2" : "xl:grid-cols-3")}>
          {favourites.map((row) => (
            <Favourite key={row.track.track_id} row={row} moved={movedOf?.(row.track.track_id)} />
          ))}
        </ol>
      )}
    </section>
  );
}

interface FavouriteProps {
  row: AlbumRanking["tracks"][number];
  moved?: ReactNode;
}

/** Alone, it has the whole width: its mark ends the banner, with nothing beside it to be taken for its own. */
function OnlyFavourite({ row: { track, score }, moved }: FavouriteProps) {
  const mark = popularityOf(score ?? 0);
  return (
    <div className="group flex items-end justify-between gap-5">
      <div className="min-w-0">
        <PlayableTitle track={track} className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight md:text-4xl" />
        <div className="mt-4 flex items-center gap-4 md:mt-5">
          <PopularityDots mark={mark} className="h-3.5 md:h-4.5" />
          {moved}
        </div>
      </div>
      <Mark mark={mark} className="text-7xl leading-[0.74] tracking-tighter md:text-[6.5rem]" />
    </div>
  );
}

function Favourite({ row: { track, score }, moved }: FavouriteProps) {
  const mark = popularityOf(score ?? 0);
  return (
    <li className="group relative min-w-0">
      <PlayableTitle track={track} className="font-semibold md:text-lg" />
      <div className="mt-1.5 flex items-center gap-3">
        <Mark mark={mark} className="text-4xl leading-none tracking-tight md:text-5xl" />
        <PopularityDots mark={mark} className="h-2.5 shrink-0 md:h-3" />
        {moved}
      </div>
    </li>
  );
}

function Mark({ mark, className }: { mark: number; className: string }) {
  return (
    <p className={cn("shrink-0 font-display font-extrabold tabular-nums", className)}>
      {t("{mark}<b> out of 10</b>", { mark: formatMark(mark), b: (words) => <span className="sr-only">{words}</span> })}
    </p>
  );
}

/**
 * A title that plays its track. Its surface covers all that is around it, up to the nearest positioned parent. The sign comes
 * under the mouse; a touch screen, which has none, always shows it. The title stays white while it plays: purple is hard to read on
 * the colours of some covers.
 */
function PlayableTitle({ track, className }: { track: Track; className: string }) {
  const { status } = usePreview(track.track_id);
  const active = status === "playing" || status === "loading";
  const failed = status === "error";
  const Icon = failed ? TriangleAlertIcon : active ? PauseIcon : PlayIcon;
  return (
    <button
      type="button"
      onClick={() => player.toggle(track.track_id)}
      aria-label={t(failed ? "No preview for {title}. Try again" : active ? "Pause {title}" : "Play {title}", { title: track.title })}
      className={cn(
        "flex max-w-full cursor-pointer items-center gap-2.5 text-left outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
        className,
      )}
    >
      <span className="truncate" data-tip={failed ? t("No preview for this track") : track.title}>
        {track.title}
      </span>
      {status === "playing" && <Equalizer className="shrink-0 group-hover:hidden" />}
      <Icon
        className={cn(
          "size-[0.8em] shrink-0 transition-opacity",
          !failed && "fill-current",
          status === "idle" && "pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100",
          status === "loading" && "animate-pulse",
          status === "playing" && "hidden group-hover:block",
        )}
        aria-hidden
      />
    </button>
  );
}
