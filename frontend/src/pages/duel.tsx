import { ArrowLeftIcon, ChevronsUpIcon, EqualIcon, HeadphonesIcon, KeyboardIcon, Undo2Icon, Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion, useTransform, type DragControls, type MotionValue, type PanInfo } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ErrorState, RankingProgress, Skeleton } from "@/components/feedback";
import { DoseDone } from "@/components/dose-done";
import { Halo } from "@/components/halo";
import { Cover } from "@/components/cover";
import { PreviewButton } from "@/components/media";
import { Takeover, type Point } from "@/components/takeover";
import { RecordDisc } from "@/components/ranking-badge";
import { EyesWon } from "@/components/eyes-won";
import { RecordWon } from "@/components/record-won";
import { duelTools } from "@/lib/duel-tools";
import { useEyesWon } from "@/lib/eyes-won";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { SwitchField } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { Volume } from "@/components/ui/volume";
import { Perch } from "@/components/visits";
import type { Contender, Pair, RecordName, Track, Verdict } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { blurredCover } from "@/lib/cover-blur";
import { thumbnail } from "@choosy/shared/cover-size";
import { invitePath, pendingInvite } from "@/lib/invites";
import { player, usePreviewStatus } from "@/lib/player";
import { preferences, usePreference } from "@/lib/preferences";
import { usePlaylist } from "@choosy/shared/queries";
import { RECORD_NAMES, recordOf } from "@choosy/shared/ranking";
import { useSpaceToggle } from "@/lib/space";
import { DUEL_CHANCE, maybeSurprise } from "@/lib/surprises";
import { playlistDuels, sideOf, useDuel, type Duel, type DuelSource, type LastChoice, type Outcome } from "@choosy/shared/use-duel";

/** How far the finger goes to choose, in pixels; a quick flick can be shorter. */
const SWIPE_DISTANCE = 60;
const SWIPE_VELOCITY = 300;
/** The pair follows the finger at half its speed. */
const DRAG_ELASTIC = 0.5;
const FULL_LEAN = SWIPE_DISTANCE * DRAG_ELASTIC;
/** Going on that far says "much better". */
const STRONG_DISTANCE = 150;
const STRONG_LEAN = STRONG_DISTANCE * DRAG_ELASTIC;

export function DuelPage() {
  const id = Number(useParams().playlistId);
  return <PlaylistDuel key={id} playlistId={id} />;
}

function PlaylistDuel({ playlistId }: { playlistId: number }) {
  const goOn = (useLocation().state as { goOn?: boolean } | null)?.goOn;
  const source = useMemo(() => playlistDuels(playlistId, goOn), [playlistId, goOn]);
  // Someone sent a link to this music: what was promised comes at the first pause.
  const invite = pendingInvite.of(playlistId);
  const { data: playlist } = usePlaylist(playlistId);
  const { record, progress } = playlist ? recordOf(playlist) : { record: undefined, progress: 0 };

  // A record that comes while one plays is celebrated. Undoing its last duel takes it back.
  const rank = playlist && (record ? RECORD_NAMES.indexOf(record) : -1);
  const [known, setKnown] = useState(rank);
  const [won, setWon] = useState<RecordName>();
  if (rank !== undefined && rank !== known) {
    setKnown(rank);
    setWon(known !== undefined && rank > known ? record : undefined);
  }

  // Eyes earned with a record come after it.
  const [afterRecord, setAfterRecord] = useState(false);
  const eyesWon = useEyesWon(afterRecord);

  // Someone else's playlist, only to look at.
  if (playlist?.role === "viewer") return <Navigate to={`/playlists/${playlistId}`} replace />;

  return (
    <DuelScreen
      source={source}
      title={playlist?.title ?? "Choosy"}
      back={`/playlists/${playlistId}`}
      interlude={
        playlist && won ? (
          <RecordWon
            playlist={playlist}
            record={won}
            onClose={() => {
              setWon(undefined);
              setAfterRecord(true);
            }}
          />
        ) : (
          eyesWon.eyes && <EyesWon eyes={eyesWon.eyes} how={eyesWon.how} onClose={eyesWon.done} />
        )
      }
      pause={(keepGoing) => (invite ? <Navigate to={invitePath(invite)} replace /> : <DoseDone playlistId={playlistId} onKeepGoing={keepGoing} />)}
      header={
        playlist && (
          // To its ranking, which a cover does not open: the way there for someone who came by a cover.
          <Link to={`/playlists/${playlistId}`} className="block rounded-lg py-1.5">
            <p className="truncate text-sm font-semibold">
              {record && <RecordDisc record={record} skin={playlist.record_skin ?? undefined} ranking={playlistId} cover={playlist.picture_med} className="mr-2 inline-block size-4 align-[-0.15em]" />}
              {playlist.title}
            </p>
            <RankingProgress value={progress} className="mt-1.5" />
          </Link>
        )
      }
    />
  );
}

interface DuelScreenProps {
  source: DuelSource;
  /** Of the browser tab. */
  title: string;
  /** Where the arrow leads, for someone who did not come from another page. */
  back: string;
  /** What is being ranked, and how far it is. A function is told whether an answer is on its way. */
  header: ReactNode | ((isAnswering: boolean) => ReactNode);
  /** One line under the question, about this pair. */
  caption?: (duel: Duel) => ReactNode;
  /** Over everything once the result has been seen. The next pair waits in silence behind it. */
  interlude?: ReactNode;
  /** Instead of the next pair, when it waits. */
  pause: (keepGoing: () => void) => ReactNode;
}

/** Two covers over the whole window, whatever they are chosen for. */
export function DuelScreen({ source, title, back, header, caption, interlude, pause }: DuelScreenProps) {
  const { matchup, paused, keepGoing, outcome, decide: answer, insist, last, strengthenLast, undo, canUndo, undoing, error, retry } =
    useDuel(source, duelTools);
  /** The pair one hears and answers: none behind an interlude. */
  const heard = interlude ? undefined : matchup;
  const dragControls = useDragControls();
  const from = (useLocation().state as { from?: string } | null)?.from ?? back;
  // How far the pair is dragged; shared with the backdrop, which follows it.
  const x = useMotionValue(0);
  const lean = useTransform(x, [-STRONG_LEAN, -FULL_LEAN, 0, FULL_LEAN, STRONG_LEAN], [-2, -1, 0, 1, 2]);

  const arena = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // Where the colours of the winner start from: the click, or else the middle of the chosen cover.
  const [start, setStart] = useState({ choice: 0, origin: { x: 0, y: 0 } });
  const decide = useCallback(
    (verdict: Verdict, click?: Point) => {
      if (outcome) {
        // The same side again: "much better".
        const side = sideOf(verdict);
        if (side && side === sideOf(outcome.verdict)) insist();
        return;
      }
      const box = arena.current?.getBoundingClientRect();
      const cover = box && { x: box.left + box.width * (sideOf(verdict) === "A" ? 0.25 : 0.75), y: box.top + box.width / 4 };
      setStart(({ choice, origin }) => ({ choice: choice + 1, origin: click ?? cover ?? origin }));
      void answer(verdict);
    },
    [answer, insist, outcome],
  );

  const chosen = outcome && sideOf(outcome.verdict);
  const winner = chosen === "A" ? matchup?.track_a : chosen === "B" ? matchup?.track_b : undefined;
  const winnerCover = blurredCover(winner?.track.cover_url);

  // The result can still be made "much better" before the interlude.
  useShortcuts(outcome ? matchup : heard, paused && !interlude, decide, undo);
  useLeaveOnEscape(from);
  useSpaceToggle(() => heard && togglePreview(heard), heard !== undefined);
  useEffect(() => () => player.stop(), []);
  useEffect(() => {
    if (!heard || !preferences.get().autoplay) return;
    const audible = [heard.track_a, heard.track_b].filter((c) => c.track.preview_url);
    const pick = audible[Math.floor(Math.random() * audible.length)];
    if (pick?.track.preview_url) void player.play(pick.track.track_id, pick.track.preview_url);
  }, [heard]);
  // Once the new covers have settled.
  useEffect(() => (heard ? maybeSurprise(DUEL_CHANCE, 700) : undefined), [heard]);
  // A duel is never silent: a preview that ends starts the other one, back and forth.
  useEffect(() => {
    if (!heard) return;
    return player.onEnded(() => {
      if (preferences.get().autoplay) switchPreview(heard);
    });
  }, [heard]);

  return (
    <div
      className="relative isolate flex min-h-dvh flex-col overflow-hidden"
      // A clicked button keeps the focus, and Space would then press it instead of pausing the preview.
      onPointerUp={() => (document.activeElement as HTMLElement | null)?.blur()}
    >
      <title>{`Which do you prefer? · ${title}`}</title>
      {!outcome && interlude}
      <Backdrop matchup={matchup} lean={lean} />
      <AnimatePresence>
        {winnerCover && !reduced && (
          <Takeover key={start.choice} origin={start.origin} cover={winnerCover} />
        )}
      </AnimatePresence>

      <header className="relative flex items-center gap-3 p-3 sm:p-5">
        <Link to={from} viewTransition aria-label="Back" className={buttonVariants({ variant: "ghost", size: "icon" })}>
          <ArrowLeftIcon />
        </Link>
        <div className="min-w-0 flex-1 sm:max-w-56">
          {typeof header === "function" ? header(outcome !== null || undoing) : header}
        </div>
        <AnimatePresence>
          {last && !outcome && !undoing && <LastChoiceSign key={last.duel.track_a.track.track_id} choice={last} onStrengthen={strengthenLast} />}
        </AnimatePresence>
        <div className="ml-auto flex items-center gap-1">
          {/* First, so that the others do not move when it appears. */}
          {canUndo && <UndoButton onUndo={undo} busy={undoing} disabled={outcome !== null} />}
          <KeyboardButton />
          <SoundButton />
        </div>
      </header>

      {/* A swipe can start anywhere below the header: the thumb rests under the covers. */}
      <main
        className="flex flex-1 touch-pan-y flex-col items-center justify-center gap-6 px-3 pb-6 select-none sm:px-6 [@media(max-height:42rem)]:gap-4 [@media(max-height:42rem)]:pb-3"
        onPointerDown={(event) => dragControls.start(event)}
      >
        {!paused && (
          <div className="max-w-full text-center">
            <h1 className="text-3xl sm:text-5xl">Which do you prefer?</h1>
            {caption && <p className="mt-1 h-6 truncate text-muted-foreground sm:mt-2">{matchup && caption(matchup)}</p>}
          </div>
        )}
        {paused ? (
          pause(keepGoing)
        ) : error && !matchup ? (
          <ErrorState error={error} onRetry={retry} />
        ) : !matchup ? (
          // Only for those who wait: most of the time the pair is there before.
          <div className={cn(ARENA, ARENA_WIDTH, "animate-in fill-mode-backwards delay-500 duration-300 fade-in")} aria-label="Loading">
            <Skeleton className={COVER_SHAPE} />
            <Skeleton className={COVER_SHAPE} />
          </div>
        ) : (
          <>
            <div className={cn("group/covers relative", ARENA_WIDTH)}>
              {/* The eyes follow the covers under the finger. */}
              <motion.div style={{ x }} className="pointer-events-none absolute inset-0">
                <Perch leaving={outcome !== null} />
              </motion.div>
              <Arena ref={arena} matchup={matchup} outcome={outcome} x={x} lean={lean} onDecide={decide} dragControls={dragControls} />
            </div>
            {/* One above the other, like the buttons of the landing page, but quiet: one looks at the covers. */}
            <div className="flex animate-in flex-col items-center gap-1 duration-500 fade-in">
              <Button
                variant="secondary"
                onClick={() => decide("D")}
                aria-disabled={outcome !== null}
                className="min-w-44 bg-foreground/8 text-foreground/80 hover:text-foreground"
              >
                <EqualIcon /> Can't choose
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => decide("S")}
                aria-disabled={outcome !== null}
                className="font-medium text-muted-foreground pointer-coarse:h-10"
              >
                Don't know one? Skip
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/**
 * What the last choice changed, at the top like the button that undoes it: the next pair does not wait for it to be read, nor
 * for a "much better". Under the header of a phone, in the middle of a large screen.
 */
function LastChoiceSign({ choice: { duel, verdict, change }, onStrengthen }: { choice: LastChoice; onStrengthen: () => void }) {
  const isLeft = sideOf(verdict) === "A";
  const { track } = isLeft ? duel.track_a : duel.track_b;
  const [before, after] = isLeft ? [change.rating_a_before, change.rating_a_after] : [change.rating_b_before, change.rating_b_after];
  const isStrong = verdict.endsWith("+");
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      className="z-10 flex shrink-0 justify-center max-sm:absolute max-sm:inset-x-0 max-sm:top-full max-sm:pointer-events-none sm:mx-auto lg:absolute lg:left-1/2 lg:-translate-x-1/2"
    >
      <button
        type="button"
        onClick={onStrengthen}
        aria-disabled={isStrong}
        aria-label={isStrong ? `${track.title}: much better` : `Much better? ${track.title}`}
        className={cn(
          "pointer-events-auto flex h-10 touch-manipulation items-center gap-2 rounded-full py-1 pr-4 pl-1.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200",
          isStrong ? "bg-primary text-primary-foreground" : "bg-foreground/10 hover:bg-foreground/15",
        )}
      >
        <Cover src={thumbnail(track.cover_url)} className="size-7 rounded-full" />
        {/* Tracks of one album have the same cover: only the title tells which one it was. */}
        <span className="max-w-20 truncate min-[24rem]:max-w-32 lg:max-w-52">{track.title}</span>
        <Gain before={before} after={after} className={cn("tabular-nums", isStrong && "text-current")} />
        <span className="flex items-center gap-1">
          <ChevronsUpIcon className="size-[1.2em]" /> {isStrong ? "Much better" : "Much better?"}
        </span>
      </button>
    </motion.div>
  );
}

function UndoButton({ onUndo, busy, disabled }: { onUndo: () => Promise<void>; busy: boolean; disabled: boolean }) {
  return (
    <Tooltip content="Undo your last choice">
      <Button
        variant="ghost"
        size="icon"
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

/** On a touch screen, which has its own buttons for the volume (see `player.ts`), only the autoplay is left to set. */
function SoundButton() {
  const autoplay = usePreference("autoplay");
  const volume = usePreference("volume");
  const Icon = volume === 0 ? VolumeXIcon : volume < 0.5 ? Volume1Icon : Volume2Icon;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-pressed={autoplay}
        aria-label="Autoplay previews"
        onClick={() => preferences.set({ autoplay: !autoplay })}
        className={cn("pointer-fine:hidden", autoplay && "bg-primary/25 text-primary-text hover:bg-primary/35 hover:text-primary-text")}
      >
        <HeadphonesIcon />
      </Button>
      <Popover
        label="Sound"
        trigger={
          <Button variant="ghost" size="icon" aria-label="Sound" className="pointer-coarse:hidden">
            <Icon />
          </Button>
        }
      >
        <Volume className="-mt-1 -ml-2.5" />
        <div className="mt-4">
          <SwitchField
            label="Autoplay"
            description="Previews play on their own."
            checked={autoplay}
            onCheckedChange={(checked) => preferences.set({ autoplay: checked })}
          />
        </div>
      </Popover>
    </>
  );
}

const SHORTCUTS = [
  ["← →", "Choose"],
  ["Shift + ← →", "Much better"],
  ["↓", "Can't choose"],
  ["↑", "Other preview"],
  ["Space", "Pause, hold for ×2"],
  ["Backspace", "Undo"],
  ["Escape", "Leave"],
];

function KeyboardButton() {
  return (
    <Popover
      label="Keyboard shortcuts"
      trigger={
        <Button variant="ghost" size="icon" aria-label="Keyboard shortcuts" className="pointer-coarse:hidden">
          <KeyboardIcon />
        </Button>
      }
    >
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-sm">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys} className="contents">
            <dt>
              <kbd className="rounded-md bg-foreground/10 px-2 py-0.5 font-sans text-xs font-semibold">{keys}</kbd>
            </dt>
            <dd className="text-muted-foreground">{action}</dd>
          </div>
        ))}
      </dl>
    </Popover>
  );
}

/** From tablets up, the covers also shrink with the height: title, pair and buttons fit without scrolling. */
const ARENA_WIDTH = "w-full sm:max-w-[clamp(22rem,calc((100dvh-21rem)*2),76rem)]";
const ARENA = "grid grid-cols-2 gap-3 sm:gap-x-5";
/** Taller on a phone, where the width is what is missing. */
const COVER_SHAPE = "w-full rounded-cover max-sm:aspect-3/4 sm:aspect-square";
/** Under the covers; always there, so the page does not jump from one duel to the next. */
const ARTIST = "h-5 truncate px-1 text-center text-sm text-muted-foreground sm:h-6 sm:text-base";

/** Two tracks of one album: nothing but the title and the sound tells them apart. */
function haveSameCover({ track_a, track_b }: Pair) {
  return track_a.track.cover_url !== null && track_a.track.cover_url === track_b.track.cover_url;
}

/** As large as the cover allows, without cutting a word on a phone. */
function titleSize(title: string) {
  const longestWord = Math.max(...title.split(/\s+/).map((word) => word.length));
  if (longestWord > 12) return "text-base sm:text-2xl";
  if (title.length > 20) return "text-lg sm:text-3xl";
  return longestWord > 8 ? "text-xl sm:text-4xl" : "text-2xl sm:text-4xl";
}

/** Whether the preview of a track is the current one, even paused. */
function useHeard(trackId: number) {
  const status = usePreviewStatus(trackId);
  return status !== "idle" && status !== "error";
}

type Side = "A" | "B";
type Fate = "won" | "lost" | "draw" | null;

function fateOf(outcome: Outcome | null, side: Side): Fate {
  if (!outcome || outcome.verdict === "S") return null;
  const chosen = sideOf(outcome.verdict);
  return chosen === null ? "draw" : chosen === side ? "won" : "lost";
}

interface ArenaProps {
  ref: RefObject<HTMLDivElement | null>;
  matchup: Pair;
  outcome: Outcome | null;
  /** Horizontal drag of the pair, in pixels. */
  x: MotionValue<number>;
  /** -1 towards the left contender, 1 towards the right one; twice that for "much better". */
  lean: MotionValue<number>;
  onDecide: (verdict: Verdict, click?: Point) => void;
  dragControls: DragControls;
}

/** Both contenders. Dragging the pair leans towards one side; letting go far enough picks it. */
function Arena({ ref, matchup, outcome, x, lean, onDecide, dragControls }: ArenaProps) {
  const reduced = useReducedMotion();
  const dragged = useRef(false);

  const onDragEnd = (_: unknown, { offset, velocity }: PanInfo) => {
    // The click that ends a drag comes right after this event: ignore that one only.
    setTimeout(() => (dragged.current = false), 0);
    const far = Math.abs(offset.x) >= SWIPE_DISTANCE;
    const flicked = Math.abs(offset.x) > 20 && velocity.x * Math.sign(offset.x) > SWIPE_VELOCITY;
    if (!far && !flicked) return;
    const side = offset.x < 0 ? "A" : "B";
    onDecide(Math.abs(offset.x) >= STRONG_DISTANCE ? `${side}+` : side);
  };
  const pick = (verdict: Verdict, click?: Point) => {
    if (!dragged.current) onDecide(verdict, click);
  };

  const key = `${matchup.track_a.track.track_id}-${matchup.track_b.track.track_id}`;
  const result = outcome?.verdict === "S" ? null : outcome?.result;
  const twins = haveSameCover(matchup);
  const [a, b] = [matchup.track_a.track, matchup.track_b.track];
  // As in an album: written once for both.
  const oneArtist = twins && a.artist === b.artist;

  return (
    <motion.div
      ref={ref}
      drag="x"
      dragControls={dragControls}
      dragListener={false}
      style={{ x }}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={DRAG_ELASTIC}
      dragMomentum={false}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={onDragEnd}
      // A layer for each thing that follows the finger: otherwise both covers and the colours behind are painted again at each step.
      className={cn(ARENA, "will-change-transform")}
    >
      <AnimatePresence mode="popLayout">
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
              twin={twins ? (side === "A" ? b : a) : undefined}
              lean={lean}
              fate={fateOf(outcome, side)}
              strong={outcome?.verdict === `${side}+`}
              withArtist={!oneArtist}
              rating={
                result &&
                (side === "A"
                  ? { before: result.rating_a_before, after: result.rating_a_after }
                  : { before: result.rating_b_before, after: result.rating_b_after })
              }
              onPick={(click) => pick(side, click)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
      {oneArtist && <p className={cn("col-span-2 sm:mt-4", ARTIST)}>{a.artist}</p>}
    </motion.div>
  );
}

interface ContenderCardProps {
  side: Side;
  contender: Contender;
  /** The other track, when it has the same cover. */
  twin: Track | undefined;
  lean: MotionValue<number>;
  fate: Fate;
  /** Chosen as much better. */
  strong: boolean;
  withArtist: boolean;
  rating: { before: number; after: number } | null | undefined;
  onPick: (click?: Point) => void;
}

/** A key pressed on a button is a click without a place. */
const placeOf = (event: MouseEvent): Point | undefined => (event.detail > 0 ? { x: event.clientX, y: event.clientY } : undefined);

/** In the middle of the cover. */
const MUCH_BETTER =
  "pointer-events-none absolute inset-0 m-auto flex size-fit items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap shadow-2xl sm:px-6 sm:py-3.5 sm:text-lg";

function ContenderCard({ side, contender, twin, lean, fate, strong, withArtist, rating, onPick }: ContenderCardProps) {
  const { track } = contender;
  const towards = useTransform(lean, (v) => (side === "A" ? -v : v));
  const scale = useTransform(towards, [-1, 0, 1], [0.94, 1, 1.05]);
  const opacity = useTransform(towards, [-1, 0, 1], [0.45, 1, 1]);
  const ring = useTransform(towards, [0, 1], [0, 1]);
  // Above the other one, which its sign may reach.
  const zIndex = useTransform(towards, (v) => (v > 0 ? 1 : 0));
  const strongSign = useTransform(towards, [1.8, 2], [0, 1]);
  // Held back while the cover follows the finger, or a phone would show only half of it.
  const strongShift = useTransform(lean, [-2, 0, 2], [60, 0, -60]);
  const twinHeard = useHeard(twin?.track_id ?? -1);
  const shaded = twin !== undefined && (fate === "lost" || (fate === null && twinHeard));

  return (
    <motion.article className="relative will-change-[transform,opacity]" style={{ scale, opacity, zIndex }}>
      <div
        className={cn(
          "relative transition duration-300 ease-out-soft",
          fate === "won" && (strong ? "scale-[1.025]" : "scale-[1.02]"),
          fate === "lost" && "scale-95 opacity-35 grayscale",
        )}
      >
        <button
          type="button"
          data-cover={side}
          onClick={(event) => onPick(placeOf(event))}
          aria-label={fate === "won" ? `${track.title} is much better` : `Prefer ${track.title} by ${track.artist}`}
          className="block w-full touch-manipulation rounded-cover transition-transform duration-300 ease-out-soft focus-visible:outline-offset-4 pointer-fine:hover:scale-[1.02]"
        >
          <Cover
            src={track.cover_url}
            className={cn(
              COVER_SHAPE,
              "shadow-2xl transition-[filter] duration-500 ease-out-soft",
              shaded && "brightness-60 saturate-60",
            )}
          />
          <span className="absolute inset-0 flex flex-col justify-end rounded-cover bg-linear-to-t from-page/95 via-page/60 via-35% to-transparent to-70% p-3 text-left sm:p-5">
            <span
              data-tip={track.title}
              className={cn(
                "line-clamp-3 font-display leading-[1.05] font-extrabold tracking-tight wrap-break-word transition-colors duration-500",
                titleSize(track.title),
                shaded && "text-foreground/70",
              )}
            >
              {track.title}
            </span>
          </span>
          <motion.span
            style={{ opacity: ring }}
            className="pointer-events-none absolute inset-0 rounded-cover ring-4 ring-primary"
            aria-hidden
          />
          {fate === "won" && (
            <span className={cn("absolute inset-0 rounded-cover ring-primary transition-shadow duration-200", strong ? "ring-8" : "ring-4")} aria-hidden />
          )}
          {fate === "won" && !strong && (
            <span className={cn(MUCH_BETTER, "bg-foreground text-page duration-200 animate-in fade-in-0 zoom-in-75")} aria-hidden>
              <ChevronsUpIcon className="size-[1.2em]" /> Much better?
            </span>
          )}
          {/* While the finger is far enough, then until the next duel. */}
          <motion.span
            style={{ opacity: strong ? 1 : strongSign, x: strongShift }}
            className={cn(MUCH_BETTER, "bg-primary text-primary-foreground transition-transform duration-200 ease-out-soft", strong && "scale-110")}
            aria-hidden
          >
            <ChevronsUpIcon className="size-[1.2em]" /> Much better
          </motion.span>
        </button>
        {track.preview_url ? (
          <PreviewButton
            trackId={track.track_id}
            title={track.title}
            url={track.preview_url}
            size="lg"
            className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4"
          />
        ) : (
          <span className="absolute top-2.5 right-2.5 rounded-full bg-page/80 px-3 py-1.5 text-xs font-medium sm:top-4 sm:right-4">
            No preview
          </span>
        )}
        <AnimatePresence>
          {rating && <RatingChange {...rating} />}
        </AnimatePresence>
      </div>
      {withArtist && (
        <p className={cn("mt-3 transition-opacity duration-300 sm:mt-7", ARTIST, fate === "lost" && "opacity-35")} data-tip={track.artist}>
          {track.artist}
        </p>
      )}
    </motion.article>
  );
}

/** Ratings stay hidden until the choice is made, so they cannot sway it. */
function RatingChange({ before, after }: { before: number; after: number }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="absolute top-2.5 left-2.5 rounded-full bg-page/85 px-3.5 py-1.5 font-semibold tabular-nums sm:top-4 sm:left-4"
    >
      {Math.round(after)} <Gain before={before} after={after} />
    </motion.p>
  );
}

function Gain({ before, after, className }: { before: number; after: number; className?: string }) {
  const change = Math.round(after) - Math.round(before);
  return (
    <span className={cn(change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground", className)}>
      {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "="}
    </span>
  );
}

interface BackdropProps {
  matchup: Pair | undefined;
  lean: MotionValue<number>;
}

/** Each side of the screen takes the colours of its cover. */
function Backdrop({ matchup, lean }: BackdropProps) {
  const heardA = useHeard(matchup?.track_a.track.track_id ?? -1);
  const heardB = useHeard(matchup?.track_b.track.track_id ?? -1);
  const twins = matchup !== undefined && haveSameCover(matchup);
  return (
    <>
      {(["A", "B"] as const).map((side) => (
        <BackdropSide
          key={side}
          side={side}
          src={(side === "A" ? matchup?.track_a : matchup?.track_b)?.track.cover_url}
          // The same colours on both sides: the one being heard is brighter.
          light={!twins || heardA === heardB ? 0.6 : (side === "A" ? heardA : heardB) ? 0.85 : 0.3}
          lean={lean}
        />
      ))}
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-page/60 via-page/40 to-page" aria-hidden />
    </>
  );
}

interface BackdropSideProps {
  side: Side;
  src: string | null | undefined;
  /** How much of the colours shows, 0 to 1. */
  light: number;
  lean: MotionValue<number>;
}

/**
 * Both sides melt into each other in the middle. Dragging towards a cover lights its side and dims the other.
 * What shows is the product of two opacities: the side's follows the drag, the image's the preview.
 */
function BackdropSide({ side, src, light, lean }: BackdropSideProps) {
  const towards = useTransform(lean, (v) => (side === "A" ? -v : v));
  const opacity = useTransform(towards, [-1, 0, 1], [0.4, 0.75, 1]);
  return (
    <motion.div
      style={{ opacity }}
      aria-hidden
      className={cn(
        "absolute inset-y-0 -z-30 w-3/4 overflow-hidden will-change-[opacity]",
        side === "A" ? "left-0" : "right-0",
      )}
    >
      <Halo src={src} opacity={light} side={side === "A" ? "left" : "right"} />
    </motion.div>
  );
}

/**
 * The arrows, and the cross under the left hand. Keys are read by their place on the keyboard:
 * Z Q S D on a French layout, W A S D on a QWERTY one. With Shift, the chosen one is much better.
 */
const KEYS: Partial<Record<string, "A" | "B" | "D" | "other" | "undo">> = {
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
 * Keys work wherever the focus is, except where they already mean something. Without a pair, during a pause,
 * only undo is left.
 */
function useShortcuts(
  matchup: Pair | undefined,
  paused: boolean,
  decide: (verdict: Verdict) => void,
  undo: () => void,
) {
  useEffect(() => {
    if (!matchup && !paused) return;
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
        decide(event.shiftKey && action !== "D" ? `${action}+` : action);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [matchup, paused, decide, undo]);
}

/** Escape leaves the duels for where the back button leads, unless it closes something open first: a window, a menu, a popover. */
function useLeaveOnEscape(to: string) {
  const navigate = useNavigate();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.repeat) return;
      if (document.querySelector("[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']")) return;
      if ((event.target as HTMLElement).closest("input, textarea")) return;
      event.preventDefault();
      void navigate(to, { viewTransition: true });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, to]);
}

/** Pauses the preview of this duel, or brings it back; without one, starts a preview. */
function togglePreview(matchup: Pair) {
  const { trackId, status } = player.getState();
  const current = [matchup.track_a, matchup.track_b].find((c) => c.track.track_id === trackId)?.track;
  if (current?.preview_url && status !== "error") player.toggle(current.track_id, current.preview_url);
  else switchPreview(matchup);
}

/** Plays the left preview, then the right one, and so on; the same one again when the other track has none. */
function switchPreview({ track_a, track_b }: Pair) {
  const current = player.getState().trackId;
  const order = current === track_a.track.track_id ? [track_b, track_a] : [track_a, track_b];
  const next = order.find((c) => c.track.preview_url);
  if (next?.track.preview_url) void player.play(next.track.track_id, next.track.preview_url);
}
