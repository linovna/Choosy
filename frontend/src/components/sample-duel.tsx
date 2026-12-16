import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { coverUrl, SONGS, type Duels, type SampleSong, type Side } from "@/lib/sample-duels";
import { clamp, fade, placePicture, step, type Spring } from "@/lib/seam";

const QUESTION = ["This song,", "or that one?"] as const;

/** Only the pixels the screen needs. `sizes`: a cover is as wide as its column, or as high as the window. */
const bigCover = (song: SampleSong) => ({
  srcSet: [500, 800, 1000, 1400].map((size) => `${coverUrl(song, size)} ${size}w`).join(", "),
  sizes: "(min-width: 64rem) max(37vw, 100vh), max(55vw, 60vh)",
  src: coverUrl(song, 1000),
});

/** How far the seam moves when a cover is about to be chosen. */
const LEAN = 0.035;
const LEANING: Spring = { speed: 11, damping: 1 };
/** How far it goes when the cover is chosen: the winner takes room as it leaves, and the next cover gives it back. */
const SWELL = 0.1;
const SWELLING: Spring = { speed: 15, damping: 1 };
/** The push of the click, in shares of the space per second: the winner grows before it is seen leaving. */
const PUSH = 1.2;
/** How much of the next pair is there when it starts giving the room back. */
const ARRIVED = 0.55;
/** Slower than the hover: the next cover is still giving the room back when it stops rising. */
const SETTLING: Spring = { speed: 7, damping: 1 };
/** The winner goes up, the next cover right under it. The other side goes down, a little later. */
const RISE: Spring = { speed: 9.5, damping: 1 };
const FALL: Spring = { speed: 8, damping: 1 };
/** Past the edge: covers cross it at speed, then nobody sees them slow down. */
const BEYOND = 0.06;
/** After a click, the pointer says nothing about the new pair until it has moved this far, in pixels. */
const INTENT = 10;
/** A pair that arrives is in full light. The time for it to react to the pointer. */
const AWAKE_MS = 300;
/** How much faster everything goes when an answer is waiting. */
const HURRY = 1.6;

interface SampleDuelProps {
  duels: Duels;
  onPick: (side: Side) => void;
  /** The visitor comes near the covers. */
  onApproach: () => void;
  className?: string;
}

/** Where a cover stands: `old` is the duel before, on its way out. */
type Role = "left" | "right" | "old-left" | "old-right" | "waiting";

/** The product, shown rather than explained, then tried: a click on a cover answers, and brings another pair. */
export function SampleDuel({ duels, onPick, onApproach, className }: SampleDuelProps) {
  const { pair, last, waiting } = duels;
  const [leaning, setLeaning] = useState<Side | null>(null);
  const [focused, setFocused] = useState<Side | null>(null);
  const clicked = useRef<{ x: number; y: number } | null>(null);
  const { stage, pick } = useMotion({ duels, leaning, onPick });
  const lean = (side: Side) => {
    clicked.current = null;
    onApproach();
    setLeaning(side);
  };

  // The other songs come after the first two, out of sight: their covers are drawn before they are needed.
  const [loaded, setLoaded] = useState(0);
  const ready = loaded >= 2;
  const roleOf = (song: number): Role => {
    if (pair.includes(song)) return song === pair[0] ? "left" : "right";
    if (last?.pair.includes(song)) return song === last.pair[0] ? "old-left" : "old-right";
    return "waiting";
  };
  return (
    <div ref={stage} className={cn("@container relative flex min-h-56 flex-1 overflow-hidden", className)}>
      <h1 className="sr-only">{QUESTION.join(" ")}</h1>
      {SONGS.map((song, index) => {
        const role = roleOf(index);
        if (role === "waiting" && !ready) return null;
        // A song that waits already knows its next side.
        const side: Side = role === "waiting" ? (waiting.indexOf(index) === 1 ? 1 : 0) : role.endsWith("left") ? 0 : 1;
        return (
          // A window, made of two frames that slide: the first one ends where the cover ends, the second starts where it starts.
          <div key={index} data-cover={role} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform">
            <div className="absolute inset-0 overflow-hidden bg-black will-change-transform">
              <div className="absolute inset-0 will-change-transform">
                <img
                  {...bigCover(song)}
                  alt=""
                  draggable={false}
                  fetchPriority={ready ? "auto" : "high"}
                  onLoad={() => setLoaded((n) => n + 1)}
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                    setLoaded((n) => n + 1);
                  }}
                  // The small cover of the ranking, until the big one is there.
                  style={{ backgroundImage: `url(${coverUrl(song, 250)})` }}
                  className="absolute top-0 left-0 max-w-none origin-top-left bg-cover will-change-transform"
                />
                <div data-shade className="absolute inset-0 bg-page opacity-0 will-change-[opacity]" />
                {/* The covers sink into the page, where the words stand. */}
                <div className="absolute inset-x-0 -bottom-px h-[max(50%,15rem)] bg-linear-to-t from-page via-page/60 via-45% to-transparent" />
                <div data-words className="absolute bottom-0 left-0 w-1/2 px-5 pb-5 will-change-transform sm:px-8 sm:pb-8 xl:px-10 xl:pb-10">
                  {/* The focus ring is here: it travels with the words. */}
                  <div
                    className={cn(
                      "w-fit max-w-full rounded-sm outline-offset-8 outline-ring",
                      (role === "left" || role === "right") && focused === side && "outline-2",
                    )}
                  >
                    <p className="font-display text-[min(6.8cqi,5rem)] leading-none font-extrabold tracking-tight whitespace-nowrap sm:leading-12">
                      {QUESTION[side]}
                    </p>
                    <p className="mt-3 text-sm leading-5 sm:mt-7 sm:truncate sm:text-base sm:leading-6">
                      <span className="font-medium max-sm:block max-sm:truncate">{song.title}</span>{" "}
                      <span className="text-foreground/70 max-sm:block max-sm:truncate">{song.artist}</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      {([0, 1] as const).map((side) => {
        const song = SONGS[pair[side]]!;
        return (
          // The buttons do not move: the middle of the space always separates them.
          <button
            key={side}
            type="button"
            onClick={(e) => {
              // The change plays in full, then the hover takes over: never both at once.
              clicked.current = { x: e.clientX, y: e.clientY };
              setLeaning(null);
              pick(side);
            }}
            onPointerEnter={(e) => e.pointerType === "mouse" && lean(side)}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || leaning === side) return;
              const from = clicked.current;
              if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > INTENT) lean(side);
            }}
            onPointerLeave={(e) => e.pointerType === "mouse" && setLeaning(null)}
            onFocus={(e) => {
              if (!e.currentTarget.matches(":focus-visible")) return;
              setFocused(side);
              lean(side);
            }}
            onBlur={() => {
              setFocused(null);
              // A click takes the focus away from the other cover: the hover of this one stays.
              setLeaning((now) => (now === side ? null : now));
            }}
            aria-label={`Prefer ${song.title} by ${song.artist}`}
            className="relative z-10 min-w-0 flex-1 outline-none"
          />
        );
      })}
    </div>
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** 1 towards the right, where the left cover grows. */
const direction = (side: Side | null) => (side === null ? 0 : side === 0 ? 1 : -1);

/** Where a cover is, in shares of the space. */
interface Spot {
  from: number;
  to: number;
  /** Height, from -1 (above) to 1 (below). */
  y?: number;
  shade: number;
  words: number;
}

interface Motion {
  /** Where the two covers of the current pair meet. */
  seam: { x: number; v: number };
  /** How much of the way is done, on the side of the winner and on the other. */
  rise: { x: number; v: number };
  fall: { x: number; v: number };
  moving: boolean;
  /** The room taken by the winner is not all given back. Once the pair is there, hovering the other cover puts an end to it. */
  settling: boolean;
  /** From 0 to 1, how much the seam darkens the cover that is behind. */
  awake: number;
  /** An answer given while the pair was still arriving. */
  answer: Side | null;
  leaning: Side | null;
  frame: number;
  last: number;
}

/** Where everyone is. Both pairs share the seam: the next cover has the width of the one it replaces. */
function spotsOf(m: Motion, winner: Side | null): Partial<Record<Role, Spot>> {
  const seam = clamp(m.seam.x);
  const behind = (side: Side) => 0.5 + direction(side) * (seam - 0.5) * m.awake;
  const left = { from: 0, to: seam };
  const right = { from: seam, to: 1 };
  const now = { left: { ...left, ...fade(behind(0), seam) }, right: { ...right, ...fade(behind(1), 1 - seam) } };
  if (!m.moving || winner === null) return now;
  const rise = clamp(m.rise.x);
  const fall = clamp(m.fall.x);
  const won = { y: -rise, shade: 0, words: 1 };
  const lost = { y: fall, shade: 0.3, words: 0.8 };
  const under = { y: 1 - rise };
  // Its words wait for the room to come back.
  const above = { y: fall - 1, words: now[winner === 0 ? "right" : "left"].words * clamp(2 * fall - 1) };
  return {
    left: { ...now.left, ...(winner === 0 ? under : above) },
    right: { ...now.right, ...(winner === 1 ? under : above) },
    "old-left": { ...left, ...(winner === 0 ? won : lost) },
    "old-right": { ...right, ...(winner === 1 ? won : lost) },
  };
}

interface MotionProps extends Pick<SampleDuelProps, "duels" | "onPick"> {
  leaning: Side | null;
}

/**
 * Moves the covers without going through React. Only transforms and opacities are written: no layout, and pictures
 * already drawn at their largest size.
 */
function useMotion({ duels, leaning, onPick }: MotionProps) {
  const stage = useRef<HTMLDivElement>(null);
  const motion = useRef<Motion>({
    seam: { x: 0.5, v: 0 },
    rise: { x: 1, v: 0 },
    fall: { x: 1, v: 0 },
    moving: false,
    settling: false,
    awake: 1,
    answer: null,
    leaning,
    frame: 0,
    last: 0,
  });
  const latest = useRef({ duels, onPick });

  const draw = useCallback(() => {
    const root = stage.current;
    if (!root) return;
    const m = motion.current;
    const { duels } = latest.current;
    const { clientWidth: width, clientHeight: height } = root;
    const full = Math.max(width / 2, height, 1) * 1.15;
    const spots = spotsOf(m, duels.last?.winner ?? null);
    const songs: Partial<Record<Role, number>> = { left: duels.pair[0], right: duels.pair[1], "old-left": duels.last?.pair[0], "old-right": duels.last?.pair[1] };
    for (const outer of root.querySelectorAll<HTMLElement>("[data-cover]")) {
      const role = outer.dataset.cover as Role;
      const spot = spots[role];
      const inner = outer.firstElementChild as HTMLElement;
      const still = inner.firstElementChild as HTMLElement;
      const picture = still.querySelector("img")!;
      picture.style.width = picture.style.height = `${full}px`;
      if (!spot) {
        // Out of sight, but drawn.
        outer.style.transform = "translateX(100%)";
        continue;
      }
      const { from, to, y = 0, shade, words } = spot;
      outer.style.zIndex = role.startsWith("old") ? "1" : "0";
      outer.style.transform = `translate(${(to - 1) * width}px, ${y * height}px)`;
      inner.style.transform = `translateX(${(from - to + 1) * width}px)`;
      still.style.transform = `translateX(${-from * width}px)`;
      const { size, left, top } = placePicture(SONGS[songs[role]!]!.framing ?? {}, to - from, width, height);
      picture.style.transform = `translate(${left + from * width}px, ${top}px) scale(${size / full})`;
      still.querySelector<HTMLElement>("[data-shade]")!.style.opacity = String(shade);
      const text = still.querySelector<HTMLElement>("[data-words]")!;
      text.style.opacity = String(words);
      // Words follow the left edge of their cover.
      text.style.transform = `translateX(${from * width}px)`;
    }
  }, []);

  const run = useCallback(() => {
    const m = motion.current;
    if (m.frame) return;
    m.last = performance.now();
    const tick = (now: number) => {
      m.frame = 0;
      const seconds = Math.min(0.05, Math.max(0, now - m.last) / 1000);
      m.last = now;
      const pace = m.answer === null ? 1 : HURRY;
      const at = (spring: Spring) => ({ ...spring, speed: spring.speed * pace });
      if (m.moving) {
        m.rise = step(m.rise, 1 + BEYOND, at(RISE), seconds);
        m.fall = step(m.fall, 1 + BEYOND, at(FALL), seconds);
        m.moving = m.rise.x < 1 || m.fall.x < 1;
      }
      const swelling = m.moving && m.rise.x < ARRIVED;
      const target = swelling ? 0.5 + direction(latest.current.duels.last!.winner) * SWELL : 0.5 + direction(m.leaning) * LEAN;
      m.seam = step(m.seam, target, at(swelling ? SWELLING : m.settling ? SETTLING : LEANING), seconds);
      // While the pair settles, both covers stay in full light, unless the seam is already on the side of a hover.
      const alone = swelling || (m.settling && direction(m.leaning) * (m.seam.x - 0.5) <= 0);
      if (!alone) m.awake += (1 - m.awake) * (1 - Math.exp((-1000 * seconds) / AWAKE_MS));
      const still = !m.moving && (alone || m.awake > 0.995) && Math.abs(m.seam.x - target) < 0.0002 && Math.abs(m.seam.v) < 0.002;
      if (still) Object.assign(m, { seam: { x: target, v: 0 }, awake: 1, settling: false });
      draw();
      if (!still) m.frame = requestAnimationFrame(tick);
      if (!m.moving && m.answer !== null) {
        const side = m.answer;
        m.answer = null;
        latest.current.onPick(side);
      }
    };
    m.frame = requestAnimationFrame(tick);
  }, [draw]);

  useLayoutEffect(() => {
    latest.current = { duels, onPick };
  }, [duels, onPick]);

  const { last } = duels;
  useLayoutEffect(() => {
    const m = motion.current;
    if (last && reducedMotion()) {
      // Nothing moves, but the answer is seen.
      stage.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], 250);
    } else if (last) {
      Object.assign(m, { moving: true, settling: true, awake: 0, rise: { x: 0, v: 0 }, fall: { x: 0, v: 0 } });
      m.seam = { x: m.seam.x, v: direction(last.winner) * PUSH };
    }
    draw();
  }, [last, draw]);

  useEffect(() => {
    const m = motion.current;
    if (!m.moving && leaning !== null && leaning !== last?.winner) m.settling = false;
    m.leaning = leaning;
    if (reducedMotion()) {
      m.seam = { x: 0.5 + direction(leaning) * LEAN, v: 0 };
      draw();
    } else run();
  }, [leaning, last, draw, run]);

  useEffect(() => {
    const m = motion.current;
    const observer = "ResizeObserver" in window ? new ResizeObserver(draw) : null;
    if (stage.current) observer?.observe(stage.current);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(m.frame);
      m.frame = 0;
    };
  }, [draw]);

  // Covers that have just been added.
  useLayoutEffect(draw);

  return {
    stage,
    /** While a pair arrives, an answer waits for it, and hurries it. */
    pick: (side: Side) => {
      if (motion.current.moving) motion.current.answer = side;
      else onPick(side);
    },
  };
}
