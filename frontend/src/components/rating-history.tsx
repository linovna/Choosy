import { memo, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Equalizer } from "@/components/media";
import type { RankedTrack, RatingHistory } from "@/lib/api";
import { cn } from "@/lib/cn";
import { exact, formatDay } from "@/lib/format";
import { player } from "@/lib/player";
import { closestMoment, closestTrack, curvePath, duelTicks, leaderAt, spread, toggleDrawn, type Drawn } from "@/lib/rating-history";
import { ratingScale } from "@/lib/rating-scale";

const COLOURS = ["text-line-1", "text-line-2", "text-line-3", "text-line-4", "text-line-5", "text-line-6"];
const DRAWN_AT_FIRST = 5;
/** How long a track has to lead under the pointer before it is heard: crossing the chart must not start them all. */
const REST_MS = 120;
/** How near a curve the mouse has to be, in pixels. */
const REACH = 16;
/** Between two titles at the end of the curves, as a share of the height of the chart. */
const TITLE_GAP = 0.055;

/** On large screens, all of it shows without scrolling, down to the title of the axis. */
const CHART_HEIGHT = "h-72 sm:h-[clamp(14rem,100dvh-23rem,32rem)]";

interface Curve {
  row: RankedTrack;
  ratings: (number | null)[];
  colour: string;
}

/** The ratings duel after duel: the favourites in colour, all the others behind them. `tracks`: best first. */
export function RatingHistoryChart({ history, tracks }: { history: RatingHistory; tracks: RankedTrack[] }) {
  const { duels, dates, ratings } = history;
  const rows = tracks.filter(({ track }) => ratings[track.track_id]);
  const [drawn, setDrawn] = useState<Drawn>(() => new Map(rows.slice(0, DRAWN_AT_FIRST).map(({ track }, i) => [track.track_id, i])));
  const [pointedId, setPointedId] = useState<number | null>(null);
  const [moment, setMoment] = useState<number | null>(null);

  const chart = useRef<HTMLDivElement>(null);

  // A finger that leaves the screen lets the figures be read: they go with the next touch elsewhere.
  const reading = moment !== null;
  useEffect(() => {
    if (!reading) return;
    const away = (event: Event) => !chart.current?.contains(event.target as Node) && setMoment(null);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [reading]);

  // The best rated track of the moment is the one heard.
  const leaderId = moment === null ? null : leaderAt(ratings, rows.map(({ track }) => track.track_id), moment);
  const leaderUrl = rows.find(({ track }) => track.track_id === leaderId)?.track.preview_url;
  useEffect(() => {
    if (leaderId === null) return;
    const play = () => void player.play(leaderId, leaderUrl);
    const timer = setTimeout(() => player.getPlayingTrackId() !== leaderId && play(), REST_MS);
    const stopListening = player.onEnded(play);
    return () => {
      clearTimeout(timer);
      stopListening();
    };
  }, [leaderId, leaderUrl]);
  useEffect(() => {
    if (reading) return () => player.stop();
  }, [reading]);

  const total = duels.at(-1) ?? 0;
  const { place, at, ticks, behind } = useMemo(() => {
    const scale = ratingScale(Object.values(ratings).flatMap((curve) => curve.filter((rating) => rating !== null)));
    return { ...scale, behind: Object.values(ratings).map((curve) => curvePath(curve, duels, scale.place)).join("") };
  }, [ratings, duels]);

  const curves: Curve[] = rows.flatMap((row) => {
    const id = row.track.track_id;
    const colour = drawn.get(id);
    if (colour === undefined && id !== pointedId && id !== leaderId) return [];
    return [{ row, ratings: ratings[id] ?? [], colour: colour === undefined ? "text-foreground" : COLOURS[colour]! }];
  });
  const ends = curves.map((curve) => place(curve.ratings.at(-1) ?? 0));
  const titles = spread(ends, TITLE_GAP);
  const toggle = (id: number) => setDrawn((now) => toggleDrawn(now, id, COLOURS.length));

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const under = closestMoment(duels, ((event.clientX - box.left) / box.width) * total);
    setMoment(under);
    if (event.pointerType !== "mouse") return;
    const rating = at((box.bottom - event.clientY) / box.height);
    setPointedId(closestTrack(ratings, under, rating, at(REACH / box.height) - at(0)));
  };
  const leave = () => {
    setMoment(null);
    setPointedId(null);
  };

  return (
    <section aria-label="History" className="mb-10">
      <p className="mb-3 text-xs text-muted-foreground" aria-hidden>
        Rating
      </p>
      <div className="pr-2 pl-11 sm:pr-44">
        <div
          ref={chart}
          className={cn("relative touch-pan-y", CHART_HEIGHT, pointedId !== null && "cursor-pointer")}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && leave()}
          onPointerCancel={leave}
          // A finger only reads: it would choose a curve at each touch.
          onClick={() => {
            if (pointedId !== null) toggle(pointedId);
            // A browser keeps quiet until the first click on the page.
            if (leaderId !== null && player.getState().status === "paused") void player.play(leaderId, leaderUrl);
          }}
          aria-hidden
        >
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-foreground/8" style={{ bottom: `${place(tick) * 100}%` }}>
              <span className="absolute right-full mr-3 -translate-y-1/2 text-xs text-muted-foreground tabular-nums">{tick}</span>
            </div>
          ))}
          <Behind path={behind} total={total} />
          <svg viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full animate-unroll overflow-visible">
            {curves.map(({ row, ratings, colour }) => (
              <path
                key={row.track.track_id}
                d={curvePath(ratings, duels, place)}
                fill="none"
                stroke="currentColor"
                strokeWidth={row.track.track_id === pointedId ? 3.5 : 2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={colour}
              />
            ))}
          </svg>

          {curves.map(({ row, colour }, i) => (
            <div key={row.track.track_id} className={colour}>
              <Dot x={1} y={ends[i]!} />
              {/* Its own mark: close to others, a title may be far from the end of its curve. */}
              <span className="absolute left-full ml-4 flex w-38 translate-y-1/2 items-center gap-2 max-sm:hidden" style={{ bottom: `${titles[i]! * 100}%` }}>
                <span className="h-1 w-3 shrink-0 rounded-full bg-current" />
                <span className={cn("truncate text-sm text-muted-foreground", row.track.track_id === pointedId && "font-medium text-foreground")}>
                  {row.track.title}
                </span>
              </span>
            </div>
          ))}

          {moment !== null && (
            <Readout
              x={duels[moment]! / total}
              title={`${exact(duels[moment]!)} ${duels[moment] === 1 ? "duel" : "duels"}, ${formatDay(dates[moment]!)}`}
              curves={curves}
              moment={moment}
              pointedId={pointedId}
              leaderId={leaderId}
              place={place}
            />
          )}

          <div className="absolute inset-x-0 top-full mt-3 h-4 text-xs text-muted-foreground tabular-nums">
            {duelTicks(total).map((tick) => (
              <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${(tick / total) * 100}%` }}>
                {exact(tick)}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-9 text-center text-xs text-muted-foreground" aria-hidden>
          Duels played
        </p>
      </div>

      <ul aria-label="Tracks to draw" className="mt-8 gap-x-6 sm:columns-2 xl:columns-3" onPointerLeave={() => setPointedId(null)}>
        {rows.map(({ track, elo_rating }, i) => {
          const colour = drawn.get(track.track_id);
          return (
            <li key={track.track_id} className="break-inside-avoid">
              <button
                type="button"
                aria-pressed={colour !== undefined}
                onClick={() => toggle(track.track_id)}
                onPointerEnter={(event) => event.pointerType === "mouse" && setPointedId(track.track_id)}
                className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-pressed:text-foreground sm:h-9"
              >
                <span className={cn("h-1 w-4 shrink-0 rounded-full", colour === undefined ? "bg-foreground/15" : ["bg-current", COLOURS[colour]])} />
                <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate" title={track.title}>
                  {track.title}
                </span>
                <span className="font-semibold tabular-nums">{Math.round(elo_rating)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every curve in one path, drawn once: there may be hundreds, and the pointer moves over them. */
const Behind = memo(function Behind({ path, total }: { path: string; total: number }) {
  return (
    <svg viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
      <path d={path} fill="none" strokeWidth={1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-foreground/12" />
    </svg>
  );
});

/** In the colour around it. `x` and `y` go from 0 to 1, from the bottom left corner. */
function Dot({ x, y }: { x: number; y: number }) {
  return (
    <span
      className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-current ring-2 ring-page"
      style={{ left: `${x * 100}%`, bottom: `${y * 100}%` }}
    />
  );
}

interface ReadoutProps {
  x: number;
  title: string;
  curves: Curve[];
  moment: number;
  pointedId: number | null;
  /** The one being heard. */
  leaderId: number | null;
  place: (rating: number) => number;
}

/** The curves in colour at one moment, best first. */
function Readout({ x, title, curves, moment, pointedId, leaderId, place }: ReadoutProps) {
  const values = curves
    .flatMap(({ row, ratings, colour }) => {
      const rating = ratings[moment];
      return rating == null ? [] : [{ track: row.track, rating, colour }];
    })
    .sort((a, b) => b.rating - a.rating);
  return (
    <div className="pointer-events-none">
      <span className="absolute inset-y-0 w-px bg-foreground/25" style={{ left: `${x * 100}%` }} />
      {values.map(({ track, rating, colour }) => (
        <div key={track.track_id} className={colour}>
          <Dot x={x} y={place(rating)} />
        </div>
      ))}
      <div
        className="absolute top-0 z-10 w-(--width) rounded-2xl bg-popover/95 p-3 text-sm shadow-2xl ring-1 ring-foreground/10 [--width:9rem] sm:[--width:15rem]"
        // Beside the line, without leaving the chart.
        style={{ [x < 0.5 ? "left" : "right"]: `min(${Math.min(x, 1 - x) * 100}% + 1rem, 100% - var(--width))` }}
      >
        <p className="text-xs text-muted-foreground tabular-nums">{title}</p>
        {values.map(({ track, rating, colour }) => (
          <p key={track.track_id} className="mt-1.5 flex items-center gap-2">
            <span className={cn("grid w-4 shrink-0 place-items-center", colour)}>
              {track.track_id === leaderId ? <Equalizer className="h-3" /> : <span className="h-1 w-3 rounded-full bg-current" />}
            </span>
            <span className="font-semibold tabular-nums">{rating}</span>
            <span className={cn("truncate text-muted-foreground", track.track_id === pointedId && "text-foreground")}>{track.title}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
