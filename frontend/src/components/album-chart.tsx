import { memo, useState } from "react";
import type { RankedTrack } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { player, usePlayingTrackId } from "@/lib/player";
import { usePreference } from "@/lib/preferences";
import { t } from "@choosy/shared/i18n";
import { formatMark, PLACEMENT_MATCHES } from "@choosy/shared/ranking";
import { ratingScale } from "@choosy/shared/rating-scale";

/** Narrowest column, in pixels, that still has room for a slanted title. Same value in the `@min-[15px]` below. */
const TITLE_COLUMN = 15;

/** On large screens, the chart shows without scrolling, down to the titles. */
const HEIGHT = "h-44 sm:h-[clamp(11rem,100dvh-31rem,28rem)]";

type Rated = Pick<RankedTrack, "track" | "position" | "elo_rating" | "matches_played">;

interface AlbumChartProps {
  tracks: Rated[];
  /** My own ratings, dotted behind those of someone else. */
  mine?: Rated[];
  /** Everyone's: marks out of ten, a hundred times. */
  isPopularity?: boolean;
}

/** One unit per track across, 0 to 1 down. The line stops at a track without any duel. */
const lineOf = (heights: (number | null)[]) =>
  heights.map((height, i) => (height === null ? "" : `${heights[i - 1] == null ? "M" : "L"}${i + 0.5} ${1 - height}`)).join("");

function ownLineOf(rows: Rated[], own: Map<number, number>) {
  const { place } = ratingScale([...own.values()]);
  return lineOf(rows.map(({ track }) => (own.has(track.track_id) ? place(own.get(track.track_id)!) : null)));
}

/** The ratings in the order of the album: where it peaks, where it dips. */
export function AlbumChart({ tracks, mine, isPopularity = false }: AlbumChartProps) {
  // The marks of everyone are not ratings: they are never hidden.
  const showRatings = usePreference("showRatings") || isPopularity;
  const figureOf = (rating: number) => (isPopularity ? formatMark(rating / 100) : String(Math.round(rating)));
  const [pointedId, setPointedId] = useState<number | null>(null);
  const activeId = usePlayingTrackId();
  const shownId = pointedId ?? activeId;

  const rows = tracks.toSorted((a, b) => a.position - b.position);
  const ranked = rows.filter((row) => row.matches_played > 0);
  if (ranked.length < 2) return null;

  const ratings = ranked.map((row) => row.elo_rating);
  const { place, ticks } = ratingScale(ratings);
  const highest = ranked[ratings.indexOf(Math.max(...ratings))];
  const lowest = ranked[ratings.indexOf(Math.min(...ratings))];
  const shown = rows.find(({ track }) => track.track_id === shownId);

  const line = lineOf(rows.map((row) => (row.matches_played > 0 ? place(row.elo_rating) : null)));
  const own = new Map(mine?.filter((row) => row.matches_played > 0).map((row) => [row.track.track_id, row.elo_rating]));
  // On its own scale: the ratings of a few duels are closer to each other than those of many.
  const ownLine = own.size > 1 && ownLineOf(rows, own);

  return (
    <section aria-label={t("Track by track")} className="mb-10">
      <p role="status" className="flex min-h-5 min-w-0 gap-2 text-sm">
        {shown && (
          <>
            <span className="truncate font-medium">{shown.track.title}</span>{" "}
            <span className="text-muted-foreground tabular-nums">{shown.matches_played === 0 ? "–" : showRatings && figureOf(shown.elo_rating)}</span>
          </>
        )}
      </p>

      <div className="mt-2 pl-10 sm:pl-16">
        <div className="relative">
          {/* The room above and below is for the figures of the highest and the lowest. */}
          <div className={cn("absolute inset-x-0 top-8", HEIGHT)} aria-hidden>
            {ticks.map((tick) => (
              <div key={tick} className="absolute inset-x-0 border-t border-foreground/8" style={{ bottom: `${place(tick) * 100}%` }}>
                <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums">{showRatings && figureOf(tick)}</span>
              </div>
            ))}
            <svg viewBox={`0 0 ${rows.length} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              {ownLine && <path d={ownLine} fill="none" strokeWidth={2} strokeLinecap="round" strokeDasharray="1 6" vectorEffect="non-scaling-stroke" className="stroke-primary-text" />}
              <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-foreground/30" />
            </svg>
          </div>

          <ol className="relative flex" onPointerLeave={() => setPointedId(null)}>
            {rows.map((row, i) => (
              <Point
                key={row.track.track_id}
                row={row}
                number={i + 1}
                count={rows.length}
                height={place(row.elo_rating)}
                rating={showRatings ? figureOf(row.elo_rating) : undefined}
                active={row.track.track_id === shownId}
                figure={row === highest ? "above" : row === lowest ? "below" : undefined}
                onPoint={setPointedId}
              />
            ))}
          </ol>
        </div>
      </div>
      {ownLine && <p className="mt-4 text-center text-xs text-muted-foreground">{t("Dotted: your ranking")}</p>}
    </section>
  );
}

interface PointProps {
  row: Rated;
  number: number;
  count: number;
  /** 0 to 1. */
  height: number;
  active: boolean;
  /** As it is read, unless the ratings are hidden. */
  rating: string | undefined;
  /** Where its rating is always written, if it is. */
  figure?: "above" | "below";
  onPoint: (trackId: number | null) => void;
}

/** A whole column, so that it is easy to point at. The pointer moving along the chart draws two of them again. */
const Point = memo(function Point({ row, number, count, height, rating, active, figure, onPoint }: PointProps) {
  const { track, matches_played } = row;
  const ranked = matches_played > 0;
  const placing = matches_played < PLACEMENT_MATCHES;
  const { title } = track;
  return (
    <li className="@container min-w-0 flex-1">
      <button
        type="button"
        aria-label={!ranked ? t("Play {title}, not ranked yet", { title }) : rating ? t("Play {title}, rated {rating}", { title, rating }) : t("Play {title}, ranked", { title })}
        onClick={() => {
          onPoint(track.track_id);
          player.toggle(track.track_id);
        }}
        onPointerEnter={() => onPoint(track.track_id)}
        onFocus={() => onPoint(track.track_id)}
        onBlur={() => onPoint(null)}
        className="block w-full rounded-lg"
      >
        <span className={cn("relative mt-8 mb-9 block", HEIGHT)}>
          <span className={cn("absolute inset-x-0 -top-8 -bottom-7 rounded-lg transition-colors", active && "bg-foreground/5")} />
          {ranked && (
            <span className="absolute left-1/2" style={{ bottom: `${height * 100}%` }}>
              <span
                className={cn(
                  "absolute size-[clamp(0.4375rem,75cqi,0.75rem)] -translate-1/2 rounded-full ring-3 ring-page transition-transform",
                  // Still being placed: hollow, as its rating is dimmed in the list.
                  placing ? "border-2 border-muted-foreground bg-page" : "bg-foreground",
                  active && "scale-140 border-primary-text",
                  active && !placing && "bg-primary-text",
                )}
              />
              {rating && (figure || active) && (
                <span
                  className={cn(
                    "absolute -translate-x-1/2 text-sm font-semibold tabular-nums",
                    figure === "below" ? "top-2.5" : "bottom-2.5",
                  )}
                >
                  {rating}
                </span>
              )}
            </span>
          )}
        </span>
        {/* As high as the titles when the columns have room for them, or as the numbers. */}
        <span
          className={cn("relative block text-xs", active ? "font-medium text-foreground" : "text-muted-foreground", !ranked && !active && "opacity-60")}
          style={{ height: `clamp(1.25rem, (100cqi - ${TITLE_COLUMN}px) * 999, 7.5rem)` }}
        >
          <span className="absolute top-0 right-1/2 hidden w-32 origin-top-right -rotate-65 sm:w-36 truncate text-right leading-none sm:-rotate-50 @min-[15px]:block">
            {track.title}
          </span>
          {(number === 1 || number % 5 === 0 || count < 10) && <span className="absolute left-1/2 -translate-x-1/2 tabular-nums @min-[15px]:hidden">{number}</span>}
        </span>
      </button>
    </li>
  );
});
