import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, EqualIcon, HeadphonesIcon, Undo2Icon } from "lucide-react";
import { AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion, useTransform, type DragControls, type MotionValue, type PanInfo } from "motion/react";
import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { Count } from "@/components/count";
import { ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { DoseDone } from "@/components/dose-done";
import { EASE_OUT_SOFT, Halo } from "@/components/halo";
import { Cover, PreviewButton } from "@/components/media";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Volume } from "@/components/ui/volume";
import { MilestoneEyes, Perch } from "@/components/visits";
import type { Contender, Matchup, Verdict } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMilestone } from "@/lib/milestones";
import { player } from "@/lib/player";
import { preferences, usePreferences } from "@/lib/preferences";
import { playlistQuery } from "@/lib/queries";
import { DUEL_CHANCE, maybeSurprise } from "@/lib/surprises";
import { useDuel, type Outcome } from "@/lib/use-duel";

/** How far the finger goes to choose, in pixels; a quick flick can be shorter. */
const SWIPE_DISTANCE = 60;
const SWIPE_VELOCITY = 300;
/** The pair follows the finger at half its speed. */
const DRAG_ELASTIC = 0.5;
const FULL_LEAN = SWIPE_DISTANCE * DRAG_ELASTIC;
/** Space kept down longer than this, in ms, is held rather than pressed. */
const HOLD_DELAY = 300;

export function DuelPage() {
  const id = Number(useParams().playlistId);
  return <Duel key={id} playlistId={id} />;
}

function Duel({ playlistId }: { playlistId: number }) {
  const { matchup, doseDone, keepGoing, outcome, decide, undo, canUndo, undoing, error, retry } = useDuel(playlistId);
  const { data: playlist } = useQuery(playlistQuery(playlistId));
  const { autoplay } = usePreferences();
  const milestone = useMilestone(playlist?.placement_progress, { answered: canUndo, settled: outcome === null, away: doseDone });
  const dragControls = useDragControls();
  const from = (useLocation().state as { from?: string } | null)?.from ?? `/playlists/${playlistId}`;
  // How far the pair is dragged; shared with the backdrop, which follows it.
  const x = useMotionValue(0);
  const lean = useTransform(x, [-FULL_LEAN, 0, FULL_LEAN], [-1, 0, 1]);

  useShortcuts(matchup, doseDone, decide, undo);
  useSpace(matchup);
  useEffect(() => () => player.stop(), []);
  useEffect(() => {
    if (!matchup || !preferences.get().autoplay) return;
    const audible = [matchup.track_a, matchup.track_b].filter((c) => c.track.preview_url);
    const pick = audible[Math.floor(Math.random() * audible.length)];
    if (pick?.track.preview_url) void player.play(pick.track.track_id, pick.track.preview_url);
  }, [matchup]);
  // Once the new covers have settled.
  useEffect(() => (matchup ? maybeSurprise(DUEL_CHANCE, 700) : undefined), [matchup]);
  // A duel is never silent: a preview that ends starts the other one, back and forth.
  useEffect(() => {
    if (!matchup) return;
    return player.onEnded(() => {
      if (preferences.get().autoplay) switchPreview(matchup);
    });
  }, [matchup]);

  // Someone else's playlist, only to look at.
  if (playlist?.role === "viewer") return <Navigate to={`/playlists/${playlistId}`} replace />;

  return (
    <div
      className="relative isolate flex min-h-dvh flex-col overflow-hidden"
      // A clicked button keeps the focus, and Space would then press it instead of pausing the preview.
      onPointerUp={() => (document.activeElement as HTMLElement | null)?.blur()}
    >
      <title>{`Which do you prefer? · ${playlist?.title ?? "Choosy"}`}</title>
      <Backdrop matchup={matchup} outcome={outcome} lean={lean} />

      <header className="flex items-center gap-3 p-3 sm:p-5">
        <Link to={from} aria-label="Back" className={buttonVariants({ variant: "ghost", size: "icon" })}>
          <ArrowLeftIcon />
        </Link>
        <div className="min-w-0 flex-1 sm:max-w-xs">
          {playlist && (
            <>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <p className="truncate font-semibold">{playlist.title}</p>
                <p className="shrink-0 text-muted-foreground tabular-nums">
                  <Count n={playlist.nb_comparisons} one="duel" />
                </p>
              </div>
              <RankingProgress value={playlist.placement_progress} className="mt-1.5" />
            </>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Tooltip
            content={
              <>
                <strong className="block font-semibold">Autoplay is {autoplay ? "on" : "off"}</strong>
                <span className="text-muted-foreground">
                  {autoplay
                    ? "A preview starts with each duel, then the other one follows."
                    : "Previews play only when you press play."}
                </span>
              </>
            }
          >
            <Button
              variant="ghost"
              size="icon"
              aria-pressed={autoplay}
              aria-label="Autoplay previews"
              onClick={() => preferences.set({ autoplay: !autoplay })}
              className={cn(autoplay && "bg-primary/25 text-primary-text hover:bg-primary/35 hover:text-primary-text")}
            >
              <HeadphonesIcon />
            </Button>
          </Tooltip>
          <Volume className="max-sm:hidden" />
        </div>
      </header>

      {/* A swipe can start anywhere below the header: the thumb rests under the covers. */}
      <main
        className="flex flex-1 touch-pan-y flex-col items-center justify-center gap-6 px-3 pb-6 select-none sm:gap-8 sm:px-6"
        onPointerDown={(event) => dragControls.start(event)}
      >
        {!doseDone && <h1 className="text-center text-3xl sm:text-5xl">Which do you prefer?</h1>}
        {doseDone ? (
          <DoseDone playlistId={playlistId} onKeepGoing={keepGoing} undo={canUndo && <UndoButton onUndo={undo} busy={undoing} />} />
        ) : error && !matchup ? (
          <ErrorState error={error} onRetry={retry} />
        ) : !matchup ? (
          <div className={cn(ARENA, ARENA_WIDTH)} aria-label="Loading">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="aspect-square w-full" />
          </div>
        ) : (
          <>
            <div className={cn("relative", ARENA_WIDTH)}>
              <MilestoneEyes milestone={milestone} />
              <Perch />
              <Arena matchup={matchup} outcome={outcome} x={x} lean={lean} onDecide={decide} dragControls={dragControls} />
            </div>
            <div className="relative">
              {/* Out of the flow: "Can't choose" stays in the middle when it appears. */}
              {canUndo && (
                <div className="absolute inset-y-0 right-full mr-3 flex items-center">
                  <UndoButton onUndo={undo} busy={undoing} disabled={outcome !== null} />
                </div>
              )}
              <Button variant="secondary" size="lg" onClick={() => void decide("D")} aria-disabled={outcome !== null}>
                <EqualIcon /> Can't choose
              </Button>
            </div>
            <p className="flex items-center gap-x-5 text-sm text-muted-foreground pointer-coarse:hidden">
              <Hint keys="← →">choose</Hint>
              <Hint keys="↓">can't choose</Hint>
              <Hint keys="↑">other preview</Hint>
              <Hint keys="Space">pause, hold for ×2</Hint>
            </p>
            <p className="text-sm text-muted-foreground pointer-fine:hidden">Tap a cover, or swipe towards it</p>
          </>
        )}
      </main>
    </div>
  );
}

function UndoButton({ onUndo, busy, disabled = false }: { onUndo: () => Promise<void>; busy: boolean; disabled?: boolean }) {
  return (
    <Tooltip content="Undo your last choice">
      <Button
        variant="secondary"
        size="icon"
        className="size-12"
        aria-label="Undo your last choice"
        onClick={() => void onUndo()}
        aria-disabled={disabled}
        busy={busy}
      >
        {!busy && <Undo2Icon />}
      </Button>
    </Tooltip>
  );
}

/** From tablets up, the covers also shrink with the height: title, pair and buttons fit without scrolling. */
const ARENA_WIDTH = "w-full max-w-4xl sm:max-w-[clamp(26rem,calc((100dvh-29rem)*2),56rem)]";
const ARENA = "grid grid-cols-2 gap-3 sm:gap-8";

type Side = "A" | "B";
type Fate = "won" | "lost" | "draw" | null;

function fateOf(outcome: Outcome | null, side: Side): Fate {
  if (!outcome) return null;
  return outcome.verdict === "D" ? "draw" : outcome.verdict === side ? "won" : "lost";
}

interface ArenaProps {
  matchup: Matchup;
  outcome: Outcome | null;
  /** Horizontal drag of the pair, in pixels. */
  x: MotionValue<number>;
  /** -1 towards the left contender, 1 towards the right one. */
  lean: MotionValue<number>;
  onDecide: (verdict: Verdict) => void;
  dragControls: DragControls;
}

/** Both contenders. Dragging the pair leans towards one side; letting go far enough picks it. */
function Arena({ matchup, outcome, x, lean, onDecide, dragControls }: ArenaProps) {
  const reduced = useReducedMotion();
  const dragged = useRef(false);

  const onDragEnd = (_: unknown, { offset, velocity }: PanInfo) => {
    // The click that ends a drag comes right after this event: ignore that one only.
    setTimeout(() => (dragged.current = false), 0);
    const far = Math.abs(offset.x) >= SWIPE_DISTANCE;
    const flicked = Math.abs(offset.x) > 20 && velocity.x * Math.sign(offset.x) > SWIPE_VELOCITY;
    if (far || flicked) onDecide(offset.x < 0 ? "A" : "B");
  };
  const pick = (verdict: Verdict) => {
    if (!dragged.current) onDecide(verdict);
  };

  const key = `${matchup.track_a.track.track_id}-${matchup.track_b.track.track_id}`;
  const result = outcome?.result;

  return (
    <motion.div
      drag="x"
      dragControls={dragControls}
      dragListener={false}
      style={{ x }}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={DRAG_ELASTIC}
      dragMomentum={false}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={onDragEnd}
      className={ARENA}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {(["A", "B"] as const).map((side) => (
          <motion.div
            key={`${key}-${side}`}
            className="min-w-0"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: side === "A" ? -60 : 60, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: reduced ? 1 : 0.9, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            <ContenderCard
              side={side}
              contender={side === "A" ? matchup.track_a : matchup.track_b}
              lean={lean}
              fate={fateOf(outcome, side)}
              rating={
                result &&
                (side === "A"
                  ? { before: result.rating_a_before, after: result.rating_a_after }
                  : { before: result.rating_b_before, after: result.rating_b_after })
              }
              onPick={() => pick(side)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

interface ContenderCardProps {
  side: Side;
  contender: Contender;
  lean: MotionValue<number>;
  fate: Fate;
  rating: { before: number; after: number } | null | undefined;
  onPick: () => void;
}

function ContenderCard({ side, contender, lean, fate, rating, onPick }: ContenderCardProps) {
  const { track } = contender;
  const towards = useTransform(lean, (v) => (side === "A" ? -v : v));
  const scale = useTransform(towards, [-1, 0, 1], [0.94, 1, 1.05]);
  const opacity = useTransform(towards, [-1, 0, 1], [0.45, 1, 1]);
  const ring = useTransform(towards, [0, 1], [0, 1]);

  return (
    <motion.article style={{ scale, opacity }}>
      <div
        className={cn(
          "relative transition duration-300 ease-out-soft",
          fate === "won" && "scale-[1.04]",
          fate === "lost" && "scale-95 opacity-35 grayscale",
        )}
      >
        <button
          type="button"
          onClick={onPick}
          aria-label={`Prefer ${track.title} by ${track.artist}`}
          className="block w-full rounded-2xl transition-transform duration-300 ease-out-soft focus-visible:outline-offset-4 pointer-fine:hover:scale-[1.02]"
        >
          <Cover
            src={contender.cover_image_url}
            className="w-full rounded-2xl shadow-2xl"
          />
          <motion.span
            style={{ opacity: ring }}
            className="pointer-events-none absolute inset-0 rounded-2xl ring-4 ring-primary"
            aria-hidden
          />
          {fate === "won" && <span className="absolute inset-0 rounded-2xl ring-4 ring-primary" aria-hidden />}
        </button>
        {track.preview_url ? (
          <PreviewButton
            trackId={track.track_id}
            title={track.title}
            url={track.preview_url}
            size="lg"
            className="absolute right-2.5 bottom-2.5 sm:right-4 sm:bottom-4"
          />
        ) : (
          <span className="absolute right-2.5 bottom-2.5 rounded-full bg-page/75 px-3 py-1.5 text-xs font-medium backdrop-blur-md sm:right-4 sm:bottom-4">
            No preview
          </span>
        )}
        <AnimatePresence>
          {rating && <RatingChange {...rating} />}
        </AnimatePresence>
      </div>
      {/* Fixed height, so the page does not jump from one duel to the next. */}
      <div className="mt-4 h-26 px-1 text-center sm:mt-5">
        <h2 className="line-clamp-2 text-lg leading-tight sm:text-2xl" title={track.title}>
          {track.title}
        </h2>
        <p className="mt-1 truncate text-sm font-medium sm:text-base">{track.artist}</p>
        <p className="truncate text-sm text-muted-foreground" title={track.album}>
          {track.album}
        </p>
      </div>
    </motion.article>
  );
}

/** Ratings stay hidden until the choice is made, so they cannot sway it. */
function RatingChange({ before, after }: { before: number; after: number }) {
  const change = Math.round(after) - Math.round(before);
  return (
    <motion.p
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="absolute top-2.5 left-2.5 rounded-full bg-page/80 px-3.5 py-1.5 font-semibold tabular-nums backdrop-blur-md sm:top-4 sm:left-4"
    >
      {Math.round(after)}{" "}
      <span className={cn(change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground")}>
        {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "="}
      </span>
    </motion.p>
  );
}

interface BackdropProps {
  matchup: Matchup | undefined;
  outcome: Outcome | null;
  lean: MotionValue<number>;
}

/** Each half of the screen takes the colours of its cover, and the duel plays out in them. */
function Backdrop({ matchup, outcome, lean }: BackdropProps) {
  return (
    <div className="absolute inset-0 -z-10" aria-hidden>
      {(["A", "B"] as const).map((side) => (
        <BackdropHalf
          key={side}
          side={side}
          src={(side === "A" ? matchup?.track_a : matchup?.track_b)?.cover_image_url}
          fate={fateOf(outcome, side)}
          lean={lean}
        />
      ))}
      <div className="absolute inset-0 bg-linear-to-b from-page/60 via-page/40 to-page" />
    </div>
  );
}

interface BackdropHalfProps {
  side: Side;
  src: string | null | undefined;
  fate: Fate;
  lean: MotionValue<number>;
}

/**
 * Dragging towards a cover lights its half and dims the other. Once chosen, the winner's colours
 * spread over the whole screen and the loser's go out.
 *
 * What shows is the product of two opacities: the half's follows the drag, the image's the result.
 * At rest, 0.75 × 0.6 = 0.45; a winner reaches 0.75.
 */
function BackdropHalf({ side, src, fate, lean }: BackdropHalfProps) {
  const reduced = useReducedMotion();
  const towards = useTransform(lean, (v) => (side === "A" ? -v : v));
  const opacity = useTransform(towards, [-1, 0, 1], [0.4, 0.75, 1]);
  return (
    <motion.div
      // Stretched from its outer edge: twice its width covers the screen.
      style={{ opacity, originX: side === "A" ? 0 : 1 }}
      initial={false}
      animate={{ scaleX: fate === "won" && !reduced ? 2 : 1 }}
      transition={{ duration: 0.4, ease: EASE_OUT_SOFT }}
      className={cn("absolute inset-y-0 w-1/2", side === "A" ? "left-0" : "right-0")}
    >
      <Halo src={src} opacity={fate === "won" ? 1 : fate === "lost" ? 0 : 0.6} />
    </motion.div>
  );
}

function Hint({ keys, children }: { keys: string; children: ReactNode }) {
  return (
    <span>
      <kbd className="mr-1.5 rounded-md bg-foreground/10 px-2 py-0.5 font-sans text-xs font-semibold text-foreground">{keys}</kbd>
      {children}
    </span>
  );
}

/**
 * The arrows, and the cross under the left hand. Keys are read by their place on the keyboard:
 * Z Q S D on a French layout, W A S D on a QWERTY one.
 */
const KEYS: Partial<Record<string, Verdict | "other" | "undo">> = {
  ArrowLeft: "A",
  KeyA: "A",
  ArrowRight: "B",
  KeyD: "B",
  ArrowDown: "D",
  KeyS: "D",
  ArrowUp: "other",
  KeyW: "other",
  Backspace: "undo",
};

/** Where keys already mean something. */
const TYPING = "input, textarea, [role='dialog'], [role='slider']";

/**
 * Keys work wherever the focus is, except where they already mean something. Without a pair, once the dose
 * is done, only undo is left.
 */
function useShortcuts(
  matchup: Matchup | undefined,
  doseDone: boolean,
  decide: (verdict: Verdict) => void,
  undo: () => void,
) {
  useEffect(() => {
    if (!matchup && !doseDone) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement).closest(TYPING)) return;

      const action = KEYS[event.code];
      if (action === "undo") {
        event.preventDefault();
        undo();
      } else if (!matchup) {
        return;
      } else if (action === "other") {
        event.preventDefault();
        switchPreview(matchup);
      } else if (action) {
        event.preventDefault();
        decide(action);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [matchup, doseDone, decide, undo]);
}

/**
 * Space pressed pauses the preview or brings it back; held, it plays at twice the speed until released,
 * even if the duel changes meanwhile. Only the release tells them apart, so that is when a press acts.
 */
function useSpace(matchup: Matchup | undefined) {
  const press = useEffectEvent(() => matchup && togglePreview(matchup));
  const hold = useEffectEvent(() => {
    player.setFast(true);
    const { status } = player.getState();
    if (matchup && status !== "playing" && status !== "loading") togglePreview(matchup);
  });

  useEffect(() => {
    let down = false;
    let held = false;
    let timer: number | undefined;
    /** True if Space was down, and released before the delay. */
    const release = () => {
      const pressed = down && !held;
      down = held = false;
      clearTimeout(timer);
      player.setFast(false);
      return pressed;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!down && (event.target as HTMLElement).closest(`${TYPING}, button, a`)) return;
      // Repeats too: each of them would scroll the page.
      event.preventDefault();
      if (down || event.repeat) return;
      down = true;
      timer = window.setTimeout(() => {
        held = true;
        hold();
      }, HOLD_DELAY);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && release()) press();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    // The release of a key is not heard from another window.
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
      release();
    };
  }, []);
}

/** Pauses the preview of this duel, or brings it back; without one, starts a preview. */
function togglePreview(matchup: Matchup) {
  const { trackId, status } = player.getState();
  const current = [matchup.track_a, matchup.track_b].find((c) => c.track.track_id === trackId)?.track;
  if (current?.preview_url && status !== "error") player.toggle(current.track_id, current.preview_url);
  else switchPreview(matchup);
}

/** Plays the left preview, then the right one, and so on; the same one again when the other track has none. */
function switchPreview({ track_a, track_b }: Matchup) {
  const current = player.getState().trackId;
  const order = current === track_a.track.track_id ? [track_b, track_a] : [track_a, track_b];
  const next = order.find((c) => c.track.preview_url);
  if (next?.track.preview_url) void player.play(next.track.track_id, next.track.preview_url);
}
