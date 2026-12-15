import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, EqualIcon, HeadphonesIcon } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue, type PanInfo } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { Cover, PreviewButton } from "@/components/media";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Volume } from "@/components/ui/volume";
import type { Contender, Matchup, Verdict } from "@/lib/api";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { player } from "@/lib/player";
import { preferences, usePreferences } from "@/lib/preferences";
import { playlistQuery } from "@/lib/queries";
import { useDuel, type Outcome } from "@/lib/use-duel";

const SWIPE_DISTANCE = 90;
const SWIPE_VELOCITY = 500;

export function DuelPage() {
  const id = Number(useParams().playlistId);
  return <Duel key={id} playlistId={id} />;
}

function Duel({ playlistId }: { playlistId: number }) {
  const { matchup, outcome, decide, error, retry } = useDuel(playlistId);
  const { data: playlist } = useQuery(playlistQuery(playlistId));
  const { autoplay } = usePreferences();
  const from = (useLocation().state as { from?: string } | null)?.from ?? `/playlists/${playlistId}`;

  useShortcuts(matchup, decide);
  useEffect(() => () => player.stop(), []);
  useEffect(() => {
    if (!matchup || !preferences.get().autoplay) return;
    const audible = [matchup.track_a, matchup.track_b].filter((c) => c.track.preview_url);
    const pick = audible[Math.floor(Math.random() * audible.length)];
    if (pick?.track.preview_url) void player.play(pick.track.track_id, pick.track.preview_url);
  }, [matchup]);
  // A duel is never silent: a preview that ends starts the other one, back and forth.
  useEffect(() => {
    if (!matchup) return;
    return player.onEnded(() => {
      if (preferences.get().autoplay) switchPreview(matchup);
    });
  }, [matchup]);

  return (
    <div
      className="relative isolate flex min-h-dvh flex-col overflow-hidden"
      // A clicked button keeps the focus, and Space would then press it instead of pausing the preview.
      onPointerUp={() => (document.activeElement as HTMLElement | null)?.blur()}
    >
      <title>{`Which do you prefer? · ${playlist?.title ?? "Music Rankings"}`}</title>
      <Backdrop matchup={matchup} />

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
                  {plural(playlist.nb_comparisons, "duel")}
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

      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-3 pb-6 sm:gap-8 sm:px-6">
        <h1 className="text-center text-3xl sm:text-5xl">Which do you prefer?</h1>
        {error && !matchup ? (
          <ErrorState error={error} onRetry={retry} />
        ) : !matchup ? (
          <div className={ARENA} aria-label="Loading">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="aspect-square w-full" />
          </div>
        ) : (
          <>
            <Arena matchup={matchup} outcome={outcome} onDecide={decide} />
            <Button variant="secondary" size="lg" onClick={() => void decide("D")} aria-disabled={outcome !== null}>
              <EqualIcon /> Can't choose
            </Button>
            <p className="flex items-center gap-x-5 text-sm text-muted-foreground pointer-coarse:hidden">
              <Hint keys="← →">choose</Hint>
              <Hint keys="↓">can't choose</Hint>
              <Hint keys="↑">other preview</Hint>
              <Hint keys="Space">pause</Hint>
            </p>
            <p className="text-sm text-muted-foreground pointer-fine:hidden">Tap a cover, or swipe towards it</p>
          </>
        )}
      </main>
    </div>
  );
}

/** From tablets up, the covers also shrink with the height: title, pair and buttons fit without scrolling. */
const ARENA = "grid w-full max-w-4xl grid-cols-2 gap-3 sm:max-w-[clamp(26rem,calc((100dvh-29rem)*2),56rem)] sm:gap-8";

interface ArenaProps {
  matchup: Matchup;
  outcome: Outcome | null;
  onDecide: (verdict: Verdict) => void;
}

/** Both contenders. Dragging the pair leans towards one side; letting go far enough picks it. */
function Arena({ matchup, outcome, onDecide }: ArenaProps) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const lean = useTransform(x, [-SWIPE_DISTANCE, 0, SWIPE_DISTANCE], [-1, 0, 1]);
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
      style={{ x }}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.5}
      dragMomentum={false}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={onDragEnd}
      className={cn(ARENA, "touch-pan-y select-none")}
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
              fate={!outcome ? null : outcome.verdict === "D" ? "draw" : outcome.verdict === side ? "won" : "lost"}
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
  side: "A" | "B";
  contender: Contender;
  /** -1 towards the left contender, 1 towards the right one. */
  lean: MotionValue<number>;
  fate: "won" | "lost" | "draw" | null;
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

/** Each half of the screen takes the colours of its cover. */
function Backdrop({ matchup }: { matchup: Matchup | undefined }) {
  return (
    <div className="absolute inset-0 -z-10 grid grid-cols-2" aria-hidden>
      {[matchup?.track_a, matchup?.track_b].map((contender, i) => (
        <div key={i} className="relative">
          <AnimatePresence>
            {contender?.cover_image_url && (
              <motion.img
                key={contender.cover_image_url}
                src={contender.cover_image_url}
                alt=""
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.45 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="absolute inset-0 size-full scale-125 object-cover blur-[80px]"
              />
            )}
          </AnimatePresence>
        </div>
      ))}
      <div className="absolute inset-0 bg-linear-to-b from-page/60 via-page/40 to-page" />
    </div>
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
const KEYS: Partial<Record<string, Verdict | "other">> = {
  ArrowLeft: "A",
  KeyA: "A",
  ArrowRight: "B",
  KeyD: "B",
  ArrowDown: "D",
  KeyS: "D",
  ArrowUp: "other",
  KeyW: "other",
};

/** Keys work wherever the focus is, except where they already mean something. */
function useShortcuts(matchup: Matchup | undefined, decide: (verdict: Verdict) => void) {
  useEffect(() => {
    if (!matchup) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, [role='dialog'], [role='slider']")) return;

      const action = KEYS[event.code];
      if (action === "other") {
        event.preventDefault();
        switchPreview(matchup);
      } else if (action) {
        event.preventDefault();
        decide(action);
      } else if (event.code === "Space" && !target.closest("button, a")) {
        event.preventDefault();
        togglePreview(matchup);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [matchup, decide]);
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
