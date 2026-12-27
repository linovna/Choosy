import { Dialog } from "@base-ui/react/dialog";
import { Maximize2Icon, Minimize2Icon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Equalizer } from "@/components/media";
import { Button } from "@/components/ui/button";
import type { RankedTrack, RatingHistory } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { exact, formatDay, plural } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { player, usePlayingTrackId } from "@/lib/player";
import { usePreference } from "@/lib/preferences";
import { closestMoment, closestTrack, curvePath, duelTicks, leaderAt, orderAt, spread, toggleDrawn, type Drawn } from "@choosy/shared/rating-history";
import { ratingScale } from "@choosy/shared/rating-scale";

const COLOURS = ["text-line-1", "text-line-2", "text-line-3", "text-line-4", "text-line-5", "text-line-6"];
const DRAWN_AT_FIRST = 5;
/** How long a track has to lead under the pointer before it is heard: crossing the chart must not start them all. */
const REST_MS = 120;
/** How near a curve the mouse has to be, in pixels. */
const REACH = 16;
/** Between two titles at the end of the curves, as a share of the height of the chart. */
const TITLE_GAP = 0.055;
/** The same in full screen, where the height depends on the window: in pixels, then what is around the chart. */
const TITLE_HEIGHT = 19;
const AROUND_FULL = 200;
/** Up to this many songs, each one slides to its new place in the list. */
const MOST_MOVING = 60;

const onResize = (listener: () => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

/** On large screens, all of it shows without scrolling, down to the title of the axis. */
const CHART_HEIGHT = "h-72 sm:h-[clamp(14rem,100dvh-23rem,32rem)]";

interface Curve {
  row: RankedTrack;
  ratings: number[];
  colour: string;
}

interface RatingHistoryChartProps {
  title: string;
  history: RatingHistory;
  /** Best first. */
  tracks: RankedTrack[];
  /** Where the button of the full screen goes: next to the tabs, not in the chart, where it would touch the titles. */
  corner: HTMLElement | null;
}

/** The ratings duel after duel: the favourites in colour, all the others behind them. */
export function RatingHistoryChart({ title, history, tracks, corner }: RatingHistoryChartProps) {
  const rows = useMemo(() => tracks.filter(({ track }) => history.ratings[track.track_id]), [tracks, history]);
  const [drawn, setDrawn] = useState<Drawn>(() => new Map(rows.slice(0, DRAWN_AT_FIRST).map(({ track }, i) => [track.track_id, i])));
  const [full, setFull] = useState(false);
  const shared = { history, rows, drawn, setDrawn };

  // Without its bars, the browser leaves the whole screen. An iPhone refuses: the chart then fills the window.
  const open = () => {
    setFull(true);
    void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const close = () => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  useEffect(() => {
    if (!full) return;
    // The Escape key leaves the full screen of the browser without reaching the page.
    const left = () => !document.fullscreenElement && setFull(false);
    document.addEventListener("fullscreenchange", left);
    return () => {
      document.removeEventListener("fullscreenchange", left);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [full]);

  return (
    <>
      {corner &&
        createPortal(
          <Button variant="secondary" onClick={open} className="max-sm:w-full">
            <Maximize2Icon /> {t("Full screen")}
          </Button>,
          corner,
        )}
      <Chart {...shared} />
      <Dialog.Root open={full} onOpenChange={(now) => !now && close()}>
        <Dialog.Portal>
          <Dialog.Popup className="fixed inset-0 z-50 flex flex-col bg-page px-4 pt-4 pb-4 outline-none sm:px-8 sm:pt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <Dialog.Title className="truncate text-xl sm:text-2xl">{title}</Dialog.Title>
              <Dialog.Close render={<Button variant="secondary" />}>
                <Minimize2Icon /> {t("Exit full screen")}
              </Dialog.Close>
            </div>
            <Chart {...shared} full />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

interface ChartProps {
  history: RatingHistory;
  rows: RankedTrack[];
  drawn: Drawn;
  setDrawn: (change: (now: Drawn) => Drawn) => void;
  /** Fills the screen, with the list on its side. */
  full?: boolean;
}

function Chart({ history: { duels, dates, ratings }, rows, drawn, setDrawn, full = false }: ChartProps) {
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

  const showRatings = usePreference("showRatings");
  // The list follows the pointer, a little behind it. It is as it is now at the last duel.
  const then = useDeferredValue(moment);
  const isPast = then !== null && then < duels.length - 1;
  const order = useMemo(() => (isPast ? orderAt(rows, ratings, then) : rows), [isPast, rows, ratings, then]);

  const total = duels.at(-1) ?? 0;
  const { place, at, ticks, behind } = useMemo(() => {
    const scale = ratingScale(Object.values(ratings).flatMap((curve) => curve));
    return { ...scale, behind: Object.values(ratings).map((curve) => curvePath(curve, duels, scale.place)).join("") };
  }, [ratings, duels]);

  const curves: Curve[] = rows.flatMap((row) => {
    const id = row.track.track_id;
    const colour = drawn.get(id);
    if (colour === undefined && id !== pointedId && id !== leaderId) return [];
    return [{ row, ratings: ratings[id] ?? [], colour: colour === undefined ? "text-foreground" : COLOURS[colour]! }];
  });
  const ends = curves.map((curve) => place(curve.ratings.at(-1) ?? 0));
  // In full screen, every curve has its title when they all fit. Otherwise, those in colour.
  const windowHeight = useSyncExternalStore(onResize, () => window.innerHeight);
  const gap = full ? TITLE_HEIGHT / Math.max(windowHeight - AROUND_FULL, TITLE_HEIGHT) : TITLE_GAP;
  const named: { row: RankedTrack; end: number; colour?: string }[] =
    full && rows.length * gap <= 1
      ? rows.map((row) => ({ row, end: place(ratings[row.track.track_id]?.at(-1) ?? 0), colour: curves.find((curve) => curve.row === row)?.colour }))
      : curves.map(({ row, colour }, i) => ({ row, end: ends[i]!, colour }));
  const titles = spread(named.map(({ end }) => end), gap);
  const toggle = useCallback((id: number) => setDrawn((now) => toggleDrawn(now, id, COLOURS.length)), [setDrawn]);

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
    <section
      aria-label={t("History")}
      className={full ? "flex min-h-0 flex-1 flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[minmax(0,1fr)] lg:gap-8" : "mb-10"}
    >
      <div className={cn(full && "flex min-h-0 flex-1 flex-col")}>
        <p className="mb-3 text-xs text-muted-foreground" aria-hidden>
          {t(showRatings ? "Rating" : "The higher, the better loved")}
        </p>
        <div className={cn("pr-2 pl-11 sm:pr-44", full && "flex min-h-0 flex-1 flex-col")}>
          <div
            ref={chart}
            className={cn("relative touch-pan-y", full ? "min-h-0 flex-1" : CHART_HEIGHT, pointedId !== null && "cursor-pointer")}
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
                <span className="absolute right-full mr-3 -translate-y-1/2 text-xs text-muted-foreground tabular-nums">{showRatings && tick}</span>
              </div>
            ))}
            <Behind path={behind} total={total} />
            <svg viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full animate-unroll overflow-visible">
              {curves.map(({ row, ratings, colour }) => (
                <CurveLine key={row.track.track_id} ratings={ratings} duels={duels} place={place} isPointed={row.track.track_id === pointedId} colour={colour} />
              ))}
            </svg>

            {named.map(({ row, end, colour }, i) => (
              <div key={row.track.track_id} className={colour ?? "text-foreground/25"}>
                {colour && <Dot x={1} y={end} />}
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
                title={[plural(duels[moment]!, "duel", "duels", exact), dates && formatDay(dates[moment]!)].filter(Boolean).join(", ")}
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
            {t("Duels played")}
          </p>
        </div>
      </div>

      <Tracks rows={order} ratings={showRatings ? ratings : undefined} moment={isPast ? then : null} drawn={drawn} toggle={toggle} point={setPointedId} full={full} />
    </section>
  );
}

interface TracksProps {
  /** In their order at that moment; null, as they are now. */
  rows: RankedTrack[];
  moment: number | null;
  /** Unless they are hidden. */
  ratings: RatingHistory["ratings"] | undefined;
  drawn: Drawn;
  toggle: (id: number) => void;
  point: (id: number | null) => void;
  full: boolean;
}

/** Every track, to choose those in colour. Apart: there may be hundreds, and the chart is drawn again at each move of the pointer. */
const Tracks = memo(function Tracks({ rows, moment, ratings, drawn, toggle, point, full }: TracksProps) {
  const playingId = usePlayingTrackId();
  const moves = !useReducedMotion() && rows.length <= MOST_MOVING;
  return (
    <ul
      aria-label={t("Tracks to draw")}
      className={
        full
          ? "min-h-0 overflow-y-auto max-lg:h-2/5 max-lg:shrink-0 short:max-lg:hidden"
          : "mt-8 gap-x-6 sm:columns-2 xl:columns-3"
      }
      onPointerLeave={() => point(null)}
    >
      {rows.map(({ track, elo_rating }, i) => {
        const id = track.track_id;
        const colour = drawn.get(id);
        const playing = id === playingId;
        return (
          <motion.li
            key={id}
            layout={moves && "position"}
            transition={{ duration: 0.25 }}
            onPointerEnter={(event) => event.pointerType === "mouse" && point(id)}
            className={cn(
              "flex break-inside-avoid items-center rounded-xl text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground",
              (colour !== undefined || playing) && "text-foreground",
            )}
          >
            <button
              type="button"
              aria-label={t("Draw {title}", { title: track.title })}
              aria-pressed={colour !== undefined}
              onClick={() => toggle(id)}
              className="group/line grid h-11 w-10 shrink-0 place-items-center rounded-xl sm:h-9"
            >
              <span
                className={cn(
                  "h-1 w-4 rounded-full transition-[height] group-hover/line:h-2",
                  colour === undefined ? "bg-foreground/15 group-hover/line:bg-foreground/40" : ["bg-current", COLOURS[colour]],
                )}
              />
            </button>
            <button
              type="button"
              aria-label={t(playing ? "Pause {title}" : "Play {title}", { title: track.title })}
              onClick={() => {
                player.toggle(id, track.preview_url);
                if (colour === undefined) toggle(id);
              }}
              className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl pr-3 text-left sm:h-9"
            >
              <span className="flex w-6 shrink-0 justify-end text-muted-foreground tabular-nums">
                {playing ? <Equalizer className="text-primary-text" /> : i + 1}
              </span>
              <span className={cn("min-w-0 flex-1 truncate", playing && "text-primary-text")} data-tip={track.title}>
                {track.title}
              </span>
              {ratings && <span className="font-semibold tabular-nums">{Math.round(moment === null ? elo_rating : (ratings[id]?.[moment] ?? elo_rating))}</span>}
            </button>
          </motion.li>
        );
      })}
    </ul>
  );
});

/** Every curve in one path, drawn once, on a layer of its own: there may be hundreds, and the pointer moves over them. */
const Behind = memo(function Behind({ path, total }: { path: string; total: number }) {
  return (
    <svg viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible will-change-transform">
      <path d={path} fill="none" strokeWidth={1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-foreground/12" />
    </svg>
  );
});

interface CurveLineProps {
  ratings: number[];
  duels: number[];
  place: (rating: number) => number;
  isPointed: boolean;
  colour: string;
}

const CurveLine = memo(function CurveLine({ ratings, duels, place, isPointed, colour }: CurveLineProps) {
  return (
    <path
      d={curvePath(ratings, duels, place)}
      fill="none"
      stroke="currentColor"
      strokeWidth={isPointed ? 3.5 : 2}
      strokeLinejoin="round"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
      className={colour}
    />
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
  const showRatings = usePreference("showRatings");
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
            {showRatings && <span className="font-semibold tabular-nums">{rating}</span>}
            <span className={cn("truncate text-muted-foreground", track.track_id === pointedId && "text-foreground")}>{track.title}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
