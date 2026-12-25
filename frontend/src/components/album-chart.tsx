import { memo, useState } from "react";
import type { RankedTrack } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { player, usePlayingTrackId } from "@/lib/player";
import { PLACEMENT_MATCHES } from "@choosy/shared/ranking";
import { ratingScale } from "@choosy/shared/rating-scale";

/** Narrowest column, in pixels, that still has room for a slanted title. Same value in the `@min-[15px]` below. */
const TITLE_COLUMN = 15;

/** On large screens, the chart shows without scrolling, down to the titles. */
const HEIGHT = "h-44 sm:h-[clamp(11rem,100dvh-31rem,28rem)]";

/** The ratings in the order of the album: where it peaks, where it dips. */
export function AlbumChart({ tracks }: { tracks: RankedTrack[] }) {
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

  // One unit per track across, 0 to 1 down. The line stops at a track without any duel.
  const line = rows
    .map((row, i) => (row.matches_played > 0 ? `${rows[i - 1]?.matches_played ? "L" : "M"}${i + 0.5} ${1 - place(row.elo_rating)}` : ""))
    .join("");

  return (
    <section aria-label="Track by track" className="mb-10">
      <p role="status" className="flex min-h-5 min-w-0 gap-2 text-sm">
        {shown && (
          <>
            <span className="truncate font-medium">{shown.track.title}</span>{" "}
            <span className="text-muted-foreground tabular-nums">{shown.matches_played > 0 ? Math.round(shown.elo_rating) : "–"}</span>
          </>
        )}
      </p>

      <div className="mt-2 pl-10 sm:pl-16">
        <div className="relative">
          {/* The room above and below is for the figures of the highest and the lowest. */}
          <div className={cn("absolute inset-x-0 top-8", HEIGHT)} aria-hidden>
            {ticks.map((tick) => (
              <div key={tick} className="absolute inset-x-0 border-t border-foreground/8" style={{ bottom: `${place(tick) * 100}%` }}>
                <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums">{tick}</span>
              </div>
            ))}
            <svg viewBox={`0 0 ${rows.length} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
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
                active={row.track.track_id === shownId}
                figure={row === highest ? "above" : row === lowest ? "below" : undefined}
                onPoint={setPointedId}
              />
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

interface PointProps {
  row: RankedTrack;
  number: number;
  count: number;
  /** 0 to 1. */
  height: number;
  active: boolean;
  /** Where its rating is always written, if it is. */
  figure?: "above" | "below";
  onPoint: (trackId: number | null) => void;
}

/** A whole column, so that it is easy to point at. The pointer moving along the chart draws two of them again. */
const Point = memo(function Point({ row, number, count, height, active, figure, onPoint }: PointProps) {
  const { track, elo_rating, matches_played } = row;
  const ranked = matches_played > 0;
  const placing = matches_played < PLACEMENT_MATCHES;
  return (
    <li className="@container min-w-0 flex-1">
      <button
        type="button"
        aria-label={`Play ${track.title}, ${ranked ? `rated ${Math.round(elo_rating)}` : "not ranked yet"}`}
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
              {(figure || active) && (
                <span
                  className={cn(
                    "absolute -translate-x-1/2 text-sm font-semibold tabular-nums",
                    figure === "below" ? "top-2.5" : "bottom-2.5",
                  )}
                >
                  {Math.round(elo_rating)}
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
