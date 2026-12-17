import { ChevronsUpIcon, EqualIcon, HeartIcon, MusicIcon, PauseIcon, PlayIcon, SkipForwardIcon, Undo2Icon } from "lucide-react";
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Equalizer } from "@/components/media";
import { Button } from "@/components/ui/button";
import type { Pair, Track, Verdict } from "@/lib/api";
import { cn } from "@/lib/cn";
import { haveSameCover, sideOf, type Side } from "@/lib/duel-sides";
import { player, usePreview, usePreviewStatus } from "@/lib/player";
import { preferences, usePreference } from "@/lib/preferences";
import type { Outcome } from "@/lib/use-duel";

/**
 * Three ways to play a duel on a phone held upright, to compare on a real one. In all of them, a touch on a cover
 * plays it. A trial: one will stay, and the choice between them will go.
 */
export interface PhoneDuelProps {
  matchup: Pair;
  outcome: Outcome | null;
  onDecide: (verdict: Verdict) => void;
  onUndo: () => void;
  canUndo: boolean;
}

const SIDES = ["A", "B"] as const;

const LAYOUTS = {
  1: { name: "Two floors", how: "Tap a cover to hear it. Tap its heart, or swipe it to the right, to choose it." },
  2: { name: "One at a time", how: "Swipe, or tap a title, to hear the other one. The button chooses the one you see." },
  3: { name: "The slider", how: "Slide up or down a little to hear a track, further to choose it. Tap = when you can't." },
} as const;

/** In the header: which of the three. */
export function PhoneLayoutSwitch() {
  const layout = usePreference("phoneDuel");
  return (
    <div role="group" aria-label="Layout of the duel" className="flex rounded-full bg-page/60 p-0.5 text-sm font-semibold">
      {([1, 2, 3] as const).map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={layout === n}
          aria-label={`${n}. ${LAYOUTS[n].name}`}
          onClick={() => {
            preferences.set({ phoneDuel: n });
            toast(`${n}. ${LAYOUTS[n].name}`, { id: "phone-duel", description: LAYOUTS[n].how, duration: 6000 });
          }}
          className={cn("size-9 rounded-full text-muted-foreground", layout === n && "bg-foreground text-page")}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function PhoneDuel(props: PhoneDuelProps) {
  const layout = usePreference("phoneDuel");
  const { track_a, track_b } = props.matchup;
  const key = `${layout}-${track_a.track.track_id}-${track_b.track.track_id}`;
  if (layout === 1) return <TwoFloors key={key} {...props} />;
  if (layout === 2) return <OneAtATime key={key} {...props} />;
  return <Slider key={key} {...props} />;
}

const trackOf = (matchup: Pair, side: Side) => (side === "A" ? matchup.track_a : matchup.track_b).track;

/** Plays a track, or pauses it. */
function toggle(track: Track) {
  if (track.preview_url) player.toggle(track.track_id, track.preview_url);
}

/** The side of the current preview, even paused. */
function useHeardSide(matchup: Pair): Side | null {
  const a = usePreviewStatus(matchup.track_a.track.track_id);
  const b = usePreviewStatus(matchup.track_b.track.track_id);
  return a !== "idle" && a !== "error" ? "A" : b !== "idle" && b !== "error" ? "B" : null;
}

/** Tells a touch from a swipe: the click that ends a swipe must not count. */
function useSwipeGuard() {
  const swiped = useRef(false);
  return {
    start: () => (swiped.current = true),
    end: ({ offset }: PanInfo) => {
      // A finger is never quite still.
      if (Math.hypot(offset.x, offset.y) < 10) swiped.current = false;
      else setTimeout(() => (swiped.current = false), 0);
    },
    /** Runs `action` for a touch only. */
    tap: (action: () => void) => () => {
      if (!swiped.current) action();
    },
  };
}

/** Where the preview is, at the bottom of what it plays. */
function PreviewLine({ trackId, className }: { trackId: number; className?: string }) {
  const { status, progress } = usePreview(trackId);
  if (status === "idle" || status === "error") return null;
  return (
    <span
      aria-hidden
      style={{ scale: `${progress} 1` }}
      className={cn("absolute inset-x-0 bottom-0 h-[3px] origin-left bg-foreground transition-[scale] duration-300 ease-linear", className)}
    />
  );
}

/** What a touch would do or does, then the rating once the answer is given. */
function Status({ track, rating }: { track: Track; rating: ReactNode }) {
  const status = usePreviewStatus(track.track_id);
  return (
    <span className="flex h-5 items-center gap-2 text-sm font-semibold text-foreground/85">
      {rating ??
        (!track.preview_url || status === "error" ? (
          "No preview"
        ) : status === "playing" || status === "loading" ? (
          <>
            <Equalizer className="h-4" /> Playing
          </>
        ) : (
          <>
            <PlayIcon className="size-4 fill-current" /> {status === "paused" ? "Paused" : "Listen"}
          </>
        ))}
    </span>
  );
}

function ratingOf(outcome: Outcome | null, side: Side) {
  const result = outcome?.verdict === "S" ? null : outcome?.result;
  if (!result) return null;
  const [before, after] = side === "A" ? [result.rating_a_before, result.rating_a_after] : [result.rating_b_before, result.rating_b_after];
  const change = Math.round(after) - Math.round(before);
  return (
    <span className="text-base tabular-nums">
      {Math.round(after)}{" "}
      <span className={cn(change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground")}>
        {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "="}
      </span>
    </span>
  );
}

/** The sharpest picture Deezer has, over the one already loaded. */
function Picture({ src, className }: { src: string | null; className?: string }) {
  if (!src) return <MusicIcon className={cn("m-auto size-1/4 text-muted-foreground/60", className)} aria-hidden />;
  return (
    <img
      src={src.replace("/500x500-", "/1000x1000-")}
      alt=""
      draggable={false}
      style={{ backgroundImage: `url("${src}")` }}
      className={cn("bg-cover bg-center object-cover object-center", className)}
    />
  );
}

function BottomBar({ outcome, onDecide, onUndo, canUndo, className }: Omit<PhoneDuelProps, "matchup"> & { className?: string }) {
  const style = "h-12 px-4 text-foreground/85";
  return (
    <div className={cn("flex shrink-0 items-center justify-between px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]", className)}>
      <Button variant="ghost" onClick={onUndo} aria-disabled={outcome !== null} className={cn(style, !canUndo && "invisible")}>
        <Undo2Icon /> Undo
      </Button>
      <Button variant="ghost" onClick={() => onDecide("D")} aria-disabled={outcome !== null} className={style}>
        <EqualIcon /> Can't choose
      </Button>
      <Button variant="ghost" onClick={() => onDecide("S")} aria-disabled={outcome !== null} className={style}>
        Skip <SkipForwardIcon />
      </Button>
    </div>
  );
}

/** One of two covers above each other. Two tracks of one album share one picture, as tall as both. */
function Floor({ side, matchup, outcome, atTop, onTap, children, sign }: {
  side: Side;
  matchup: Pair;
  outcome: Outcome | null;
  /** The text is at the top: a thumb is in the middle of the screen. */
  atTop?: boolean;
  onTap: () => void;
  children?: ReactNode;
  /** In the middle of the cover. */
  sign?: ReactNode;
}) {
  const track = trackOf(matchup, side);
  const heard = useHeardSide(matchup);
  const chosen = outcome && sideOf(outcome.verdict);
  const won = chosen === side;
  const dimmed = chosen ? !won : heard !== null && heard !== side;
  const twins = haveSameCover(matchup);
  return (
    <div
      className="relative min-h-0 basis-0 overflow-hidden bg-muted transition-[flex-grow] duration-500 ease-out-soft"
      style={{ flexGrow: won ? 2 : chosen ? 1 : heard === side ? 1.3 : 1 }}
    >
      <button
        type="button"
        onClick={onTap}
        aria-label={`Play ${track.title} by ${track.artist}`}
        className={cn("absolute inset-0 size-full touch-none overflow-hidden text-left outline-offset-[-4px] transition duration-300", chosen && !won && "opacity-50 grayscale")}
      >
        <Picture
          src={track.cover_url}
          className={cn(
            "absolute inset-x-0 w-full transition-[filter] duration-500 ease-out-soft",
            twins ? cn("h-[100cqh]", side === "A" ? "top-0" : "bottom-0") : "inset-y-0 h-full",
            dimmed && "brightness-50 saturate-50",
          )}
        />
        <span
          className={cn(
            "absolute inset-0 flex flex-col gap-1.5 px-5",
            atTop
              ? "bg-linear-to-b from-page/90 via-page/50 via-45% to-transparent to-80% pt-[calc(env(safe-area-inset-top)+4.75rem)]"
              : "justify-end bg-linear-to-t from-page/90 via-page/50 via-35% to-transparent to-70% pb-5",
            sign === undefined && !atTop && "pr-26",
          )}
        >
          <Status track={track} rating={ratingOf(outcome, side)} />
          <span className={cn("line-clamp-3 font-display font-extrabold tracking-tight wrap-break-word", track.title.length > 18 ? "text-2xl/none" : "text-4xl/none")}>
            {track.title}
          </span>
          <span className="truncate text-sm text-foreground/75">{track.artist}</span>
        </span>
        <PreviewLine trackId={track.track_id} />
        {won && <span className={cn("absolute inset-0 ring-primary ring-inset", sideStrong(outcome) ? "ring-8" : "ring-4")} aria-hidden />}
      </button>
      {sign}
      {children}
    </div>
  );
}

const sideStrong = (outcome: Outcome | null) => outcome?.verdict === "A+" || outcome?.verdict === "B+";

const PILL = "pointer-events-none flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap shadow-2xl";

/** How far a swipe goes to choose, in pixels, and to say "much better". */
const CHOOSE = 80;
const STRONG = 190;

function TwoFloors(props: PhoneDuelProps) {
  return (
    <div className="flex h-full flex-col duration-300 animate-in fade-in-0">
      <div className="@container-[size] flex min-h-0 flex-1 flex-col">
        {SIDES.map((side) => (
          <SwipedFloor key={side} side={side} {...props} />
        ))}
      </div>
      <BottomBar {...props} className="bg-page" />
    </div>
  );
}

function SwipedFloor({ side, matchup, outcome, onDecide }: PhoneDuelProps & { side: Side }) {
  const track = trackOf(matchup, side);
  const guard = useSwipeGuard();
  const x = useMotionValue(0);
  const ring = useTransform(x, [15, CHOOSE], [0, 1]);
  const [reach, setReach] = useState<"" | "chosen" | "strong">("");
  const won = outcome !== null && sideOf(outcome.verdict) === side;
  const strong = won ? sideStrong(outcome) : reach === "strong";
  const purple = won || reach !== "";
  return (
    <motion.div
      className="contents"
      onPanStart={guard.start}
      onPan={(_, { offset }) => {
        if (outcome) return;
        x.set(offset.x);
        setReach(offset.x >= STRONG ? "strong" : offset.x >= CHOOSE ? "chosen" : "");
      }}
      onPanEnd={(_, info) => {
        guard.end(info);
        setReach("");
        void animate(x, 0, { duration: 0.25 });
        const { offset, velocity } = info;
        const flicked = offset.x > 30 && velocity.x > 400 && Math.abs(offset.x) > Math.abs(offset.y);
        if (outcome || !(offset.x >= CHOOSE || flicked)) return;
        onDecide(offset.x >= STRONG ? `${side}+` : side);
      }}
    >
      <Floor side={side} matchup={matchup} outcome={outcome} onTap={guard.tap(() => !outcome && toggle(track))}>
        <motion.span style={{ opacity: ring }} className="pointer-events-none absolute inset-0 ring-4 ring-primary ring-inset" aria-hidden />
        <div className="absolute right-4 bottom-5 flex flex-col items-end gap-4">
          {(won || reach === "strong") && (
            <span className={cn(PILL, strong ? "bg-primary text-primary-foreground" : "bg-foreground text-page", "animate-in fade-in-0 zoom-in-75")} aria-hidden>
              <ChevronsUpIcon className="size-4" /> Much better{!strong && "?"}
            </span>
          )}
          <button
            type="button"
            onClick={guard.tap(() => onDecide(side))}
            aria-label={won ? `${track.title} is much better` : `Prefer ${track.title} by ${track.artist}`}
            className={cn(
              "grid size-17 touch-none place-items-center rounded-full backdrop-blur-md transition duration-200 ease-out-soft active:scale-90",
              purple ? "scale-110 bg-primary text-primary-foreground" : "bg-foreground text-page",
            )}
          >
            <HeartIcon className={cn("size-7.5", purple && "fill-current")} />
          </button>
        </div>
      </Floor>
    </motion.div>
  );
}

/** Of the covers in the row, in pixels. */
const GAP = 12;

function OneAtATime(props: PhoneDuelProps) {
  const { matchup, outcome, onDecide } = props;
  const heard = useHeardSide(matchup);
  const [shown, setShown] = useState<Side>(heard ?? "A");
  // A preview that ends starts the other one: the picture follows the sound.
  const [followed, setFollowed] = useState(heard);
  if (heard !== followed) {
    setFollowed(heard);
    if (heard) setShown(heard);
  }
  const guard = useSwipeGuard();
  const x = useMotionValue(0);
  
  const show = (side: Side) => {
    if (outcome || side === shown) return;
    const track = trackOf(matchup, side);
    setShown(side);
    if (!track.preview_url) player.stop();
    else if (preferences.get().autoplay || heard) void player.play(track.track_id, track.preview_url);
  };
  const track = trackOf(matchup, shown);
  const won = outcome !== null && sideOf(outcome.verdict) !== null;
  const strong = sideStrong(outcome);

  return (
    <motion.div
      className="flex h-full touch-none flex-col gap-5 pt-[calc(env(safe-area-inset-top)+4.5rem)] duration-300 animate-in fade-in-0"
      onPanStart={guard.start}
      onPan={(_, { offset }) => {
        const beyond = shown === "A" ? offset.x > 0 : offset.x < 0;
        x.set(beyond ? offset.x / 4 : offset.x);
      }}
      onPanEnd={(_, info) => {
        guard.end(info);
        const { offset, velocity } = info;
        if (Math.abs(offset.x) > 50 || (Math.abs(offset.x) > 20 && Math.abs(velocity.x) > 300)) show(offset.x < 0 ? "B" : "A");
        void animate(x, 0, { type: "spring", stiffness: 380, damping: 36 });
      }}
    >
      {/* As large as the width allows, or the height when the screen is low. */}
      <div className="@container-[size] min-h-0 flex-1">
        <div
          className="h-full transition-transform duration-450 ease-out-soft [--cover:min(100cqh,84cqw)]"
          style={{ transform: shown === "A" ? "none" : `translateX(calc(-1 * var(--cover) - ${GAP}px))` }}
        >
          <motion.div style={{ x, gap: GAP }} className="flex h-full items-center pl-[calc((100cqw-var(--cover))/2)]">
            {SIDES.map((side) => {
              const { cover_url, title, artist } = trackOf(matchup, side);
              return (
                <button
                  key={side}
                  type="button"
                  aria-label={`${side === shown ? "Play" : "Show"} ${title} by ${artist}`}
                  onClick={guard.tap(() => (side === shown ? !outcome && toggle(track) : show(side)))}
                  className={cn(
                    "relative grid size-(--cover) shrink-0 touch-none overflow-hidden rounded-cover bg-muted shadow-2xl transition duration-400 ease-out-soft",
                    side !== shown && "scale-94 brightness-50 saturate-60",
                    side === shown && won && cn("ring-primary", strong ? "ring-8" : "ring-4"),
                  )}
                >
                  <Picture src={cover_url} className="size-full" />
                  {side === shown && !outcome && <PlaySign track={track} />}
                </button>
              );
            })}
          </motion.div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 px-5">
        {SIDES.map((side) => {
          const { track_id, title, artist } = trackOf(matchup, side);
          return (
            <button
              key={side}
              type="button"
              aria-pressed={side === shown}
              onClick={guard.tap(() => show(side))}
              className={cn("relative flex h-28 touch-none flex-col gap-1 border-t-[3px] border-foreground/20 pt-3 text-left transition-colors duration-300", side !== shown && "text-foreground/55")}
            >
              <PreviewLine trackId={track_id} className="-top-[3px] bottom-auto" />
              <span className={cn("line-clamp-3 font-display font-extrabold tracking-tight wrap-break-word", title.length > 26 ? "text-lg/tight" : "text-xl/tight")}>{title}</span>
              <span className="w-full truncate text-sm opacity-75">{ratingOf(outcome, side) ?? artist}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-1 px-5">
        <Button
          variant={won && !strong ? "light" : "primary"}
          onClick={() => onDecide(shown)}
          aria-label={won ? `${track.title} is much better` : `Prefer ${track.title} by ${track.artist}`}
          className="h-15 text-base"
        >
          {won ? <ChevronsUpIcon /> : <HeartIcon />}
          {won ? `Much better${strong ? "" : "?"}` : "I prefer this one"}
        </Button>
        <BottomBar {...props} className="-mx-4" />
      </div>
    </motion.div>
  );
}

function PlaySign({ track }: { track: Track }) {
  const status = usePreviewStatus(track.track_id);
  if (!track.preview_url || status === "error") return <span className={cn(PILL, "absolute right-3 bottom-3 bg-page/80")}>No preview</span>;
  const Icon = status === "playing" || status === "loading" ? PauseIcon : PlayIcon;
  return (
    <span className="absolute right-3 bottom-3 grid size-13 place-items-center rounded-full bg-page/75 backdrop-blur-md" aria-hidden>
      <Icon className="size-6 fill-current" />
    </span>
  );
}

/** How far the thumb goes, in pixels: to hear, to choose, to say "much better". */
const HEAR = 24;
const PUSH = 110;
const PUSH_STRONG = 180;

/** The thumb can slide from anywhere: the round button shows where it is. */
function Slider({ matchup, outcome, onDecide, onUndo, canUndo }: PhoneDuelProps) {
  const heard = useHeardSide(matchup);
  const guard = useSwipeGuard();
  const y = useMotionValue(0);
  const left = useTransform(y, (v) => 1 - Math.max(0, Math.min(1, (Math.abs(v) - HEAR) / (PUSH - HEAR))));
  const [reach, setReach] = useState<{ side: Side; step: "hear" | "chosen" | "strong" } | null>(null);
  const won = outcome && sideOf(outcome.verdict);
  const strong = won ? sideStrong(outcome) : reach?.step === "strong";
  const picked = won ?? (reach && reach.step !== "hear" ? reach.side : null);
  const Icon = picked ? HeartIcon : reach ? PlayIcon : EqualIcon;

  return (
    <motion.div
      className="@container-[size] relative flex h-full touch-none flex-col duration-300 animate-in fade-in-0"
      onPanStart={guard.start}
      onPan={(_, { offset }) => {
        if (outcome) return;
        y.set(Math.max(-PUSH_STRONG - 10, Math.min(PUSH_STRONG + 10, offset.y)));
        const far = Math.abs(offset.y);
        if (far < HEAR) return setReach(null);
        const side = offset.y < 0 ? "A" : "B";
        // Once per crossing, so that a preview paused or over does not start again under the finger.
        if (reach?.side !== side && heard !== side) {
          const track = trackOf(matchup, side);
          if (track.preview_url) void player.play(track.track_id, track.preview_url);
        }
        setReach({ side, step: far >= PUSH_STRONG ? "strong" : far >= PUSH ? "chosen" : "hear" });
      }}
      onPanEnd={(_, info) => {
        guard.end(info);
        if (reach && reach.step !== "hear" && !outcome) onDecide(reach.step === "strong" ? `${reach.side}+` : reach.side);
        setReach(null);
        void animate(y, 0, { type: "spring", stiffness: 420, damping: 34 });
      }}
    >
      {SIDES.map((side) => (
        <Floor
          key={side}
          side={side}
          matchup={matchup}
          outcome={outcome}
          atTop={side === "A"}
          // Once chosen, the same cover again says "much better".
          onTap={guard.tap(() => (outcome ? won === side && onDecide(side) : toggle(trackOf(matchup, side))))}
          sign={
            won === side ? (
              <span className={cn(PILL, "absolute inset-0 m-auto size-fit", side === "A" ? "translate-y-6" : "-translate-y-6", strong ? "bg-primary text-primary-foreground" : "bg-foreground text-page")} aria-hidden>
                <ChevronsUpIcon className="size-4" /> Much better{!strong && "?"}
              </span>
            ) : null
          }
        />
      ))}
      <div
        className={cn("absolute inset-x-0 flex justify-center transition-[top,opacity] duration-500 ease-out-soft", won && "opacity-0")}
        style={{ top: `${heard === "A" ? 56.5 : heard === "B" ? 43.5 : 50}%` }}
      >
        <motion.button
          type="button"
          style={{ y }}
          onClick={guard.tap(() => onDecide("D"))}
          aria-disabled={outcome !== null}
          aria-label="Can't choose"
          className={cn("absolute -top-9.5 grid size-19 touch-none place-items-center rounded-full shadow-2xl transition-colors", picked ? "bg-primary text-primary-foreground" : "bg-foreground text-page")}
        >
          {/* Above the thumb, which hides the rest. */}
          {picked && !won && (
            <span className={cn(PILL, "absolute bottom-full mb-4 bg-primary text-primary-foreground")} aria-hidden>
              {strong ? "Much better" : "I prefer this one"}
            </span>
          )}
          <Icon className={cn("size-8", (picked || reach) && "fill-current")} />
          <svg viewBox="0 0 36 36" className="absolute -inset-1.5 -rotate-90" aria-hidden>
            <motion.circle cx="18" cy="18" r="17" fill="none" strokeWidth="2" pathLength={1} strokeDasharray="1" style={{ strokeDashoffset: left }} className="stroke-primary" />
          </svg>
        </motion.button>
      </div>
      <div className="absolute right-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] flex">
        {canUndo && (
          <Button variant="ghost" onClick={onUndo} aria-disabled={outcome !== null} aria-label="Undo your last choice" className="h-12 px-4 text-lg text-foreground/85">
            <Undo2Icon />
          </Button>
        )}
        <Button variant="ghost" onClick={() => onDecide("S")} aria-disabled={outcome !== null} className="h-12 px-4 text-foreground/85">
          Skip <SkipForwardIcon />
        </Button>
      </div>
    </motion.div>
  );
}
