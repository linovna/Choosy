import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { reducedMotion } from "@/lib/motion";
import { SONGS, type Duels, type SampleSong, type Side } from "@/lib/sample-duels";
import { coverUrl } from "@choosy/shared/cover-size";
import { phrase, t } from "@choosy/shared/i18n";
import { clamp, fade, placePicture, step, type Framing, type Spring } from "@/lib/seam";

const QUESTION = [phrase("This song,"), phrase("or that one?")] as const;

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
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const first = [...stage.current!.querySelectorAll("img")].map((picture) => picture.decode?.());
    void Promise.allSettled(first).then(() => setReady(true));
  }, [stage]);
  const roleOf = (song: number): Role => {
    if (pair.includes(song)) return song === pair[0] ? "left" : "right";
    if (last?.pair.includes(song)) return song === last.pair[0] ? "old-left" : "old-right";
    return "waiting";
  };
  return (
    <div ref={stage} className={cn("@container relative flex min-h-56 flex-1 overflow-hidden", className)}>
      <h1 className="sr-only">{QUESTION.map((words) => t(words)).join(" ")}</h1>
      {SONGS.map((song, index) => {
        const role = roleOf(index);
        if (role === "waiting" && !ready) return null;
        // A song that waits already knows its next side.
        const side: Side = role === "waiting" ? (waiting.indexOf(index) === 1 ? 1 : 0) : role.endsWith("left") ? 0 : 1;
        const first = firstStyles(index);
        return (
          // A window, made of two frames that slide: the first one ends where the cover ends, the second starts where it starts.
          <div key={index} data-cover={role} aria-hidden style={first.outer} className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform">
            <div style={first.inner} className="absolute inset-0 overflow-hidden bg-black will-change-transform">
              <div style={first.still} className="absolute inset-0 will-change-transform">
                <img
                  {...bigCover(song)}
                  alt=""
                  draggable={false}
                  fetchPriority={ready ? "auto" : "high"}
                  onError={(e) => (e.currentTarget.hidden = true)}
                  // The small cover of the ranking, until the big one is there.
                  style={{ backgroundImage: `url(${coverUrl(song, 250)})`, ...first.picture }}
                  className="absolute top-0 left-0 max-w-none origin-top-left bg-cover will-change-transform"
                />
                <div data-shade className="absolute inset-0 bg-page opacity-0 will-change-[opacity]" />
                {/* The covers sink into the page, where the words stand. */}
                <div className="absolute inset-x-0 -bottom-px h-[max(50%,15rem)] bg-linear-to-t from-page via-page/60 via-45% to-transparent" />
                <div data-words style={first.words} className="absolute bottom-0 left-0 w-1/2 px-5 pb-5 will-change-transform sm:px-8 sm:pb-8 xl:px-10 xl:pb-10">
                  {/* The focus ring is here: it travels with the words. */}
                  <div
                    className={cn(
                      "w-fit max-w-full rounded-sm outline-offset-8 outline-ring",
                      (role === "left" || role === "right") && focused === side && "outline-2",
                    )}
                  >
                    <p className="font-display text-[min(6.8cqi,5rem)] leading-none font-extrabold tracking-tight whitespace-nowrap sm:leading-12">
                      {t(QUESTION[side])}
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
            aria-label={t("Prefer {title} by {artist}", { title: song.title, artist: song.artist })}
            className="relative z-10 min-w-0 flex-1 outline-none"
          />
        );
      })}
    </div>
  );
}

/** The pictures are drawn once, at their largest size. */
const drawn = (width: number, height: number) => Math.max(width / 2, height, 1) * 1.15;
/**
 * The first two covers side by side, in CSS alone: the page shows before its code has arrived. `draw` then writes over it,
 * so these never change.
 */
function firstStyles(index: number): Partial<Record<"outer" | "inner" | "still" | "picture" | "words", CSSProperties>> {
  if (index > 1) return { outer: { transform: "translateX(100%)" } };
  const { x = 0.5, y = 0.5 } = SONGS[index]!.framing ?? {};
  const position = `${x * 100}% ${y * 100}%`;
  return {
    outer: { transform: `translateX(${(index - 1) * 50}%)` },
    inner: { transform: "translateX(50%)" },
    still: { transform: `translateX(${index * -50}%)` },
    picture: { width: "50%", height: "100%", objectFit: "cover", objectPosition: position, backgroundPosition: position, transform: `translateX(${index * 100}%)` },
    words: { transform: `translateX(${index * 100}%)` },
  };
}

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
}

/** What bears on the movement. */
interface Will {
  winner: Side | null;
  leaning: Side | null;
  /** An answer is waiting for the pair to arrive. */
  hurried: boolean;
}

/** The movement, `seconds` later. `still` when nothing will move any more. */
function advance(m: Motion, { winner, leaning, hurried }: Will, seconds: number): Motion & { still: boolean } {
  const at = (spring: Spring) => (hurried ? { ...spring, speed: spring.speed * HURRY } : spring);
  let { rise, fall, moving, awake } = m;
  if (moving) {
    rise = step(rise, 1 + BEYOND, at(RISE), seconds);
    fall = step(fall, 1 + BEYOND, at(FALL), seconds);
    moving = rise.x < 1 || fall.x < 1;
  }
  const swelling = moving && rise.x < ARRIVED;
  const target = 0.5 + (swelling ? direction(winner) * SWELL : direction(leaning) * LEAN);
  const seam = step(m.seam, target, at(swelling ? SWELLING : m.settling ? SETTLING : LEANING), seconds);
  // While the pair settles, both covers stay in full light, unless the seam is already on the side of a hover.
  const alone = swelling || (m.settling && direction(leaning) * (seam.x - 0.5) <= 0);
  if (!alone) awake += (1 - awake) * (1 - Math.exp((-1000 * seconds) / AWAKE_MS));
  const still = !moving && (alone || awake > 0.995) && Math.abs(seam.x - target) < 0.0002 && Math.abs(seam.v) < 0.002;
  if (still) return { seam: { x: target, v: 0 }, rise, fall, moving, settling: false, awake: 1, still };
  return { seam, rise, fall, moving, settling: m.settling, awake, still };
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

/** One moment of a movement, `at` seconds after its start. */
type Moment = Motion & { at: number };

const PARTS = ["outer", "inner", "still", "picture", "shade", "words"] as const;
type Look = Record<(typeof PARTS)[number], { transform?: string; opacity?: string }>;
const round = (pixels: number) => Math.round(pixels * 100) / 100;

function lookOf({ from, to, y = 0, shade, words }: Spot, framing: Framing, width: number, height: number): Look {
  const { size, left, top } = placePicture(framing, to - from, width, height);
  return {
    outer: { transform: `translate(${round((to - 1) * width)}px, ${round(y * height)}px)` },
    inner: { transform: `translateX(${round((from - to + 1) * width)}px)` },
    still: { transform: `translateX(${round(-from * width)}px)` },
    picture: { transform: `translate(${round(left + from * width)}px, ${round(top)}px) scale(${size / drawn(width, height)})` },
    shade: { opacity: shade.toFixed(3) },
    // Words follow the left edge of their cover.
    words: { transform: `translateX(${round(from * width)}px)`, opacity: words.toFixed(3) },
  };
}

/**
 * Moves the covers without going through React. When something happens, the whole movement to come is computed at once and
 * handed over to the browser, which plays it apart from the page's code: a slow or busy processor does not make it jerk.
 * Only transforms and opacities change, so nothing is laid out or painted again.
 */
function useMotion({ duels, leaning, onPick }: MotionProps) {
  const stage = useRef<HTMLDivElement>(null);
  /** Kept: reading it would make the browser lay out the page. */
  const space = useRef<{ width: number; height: number } | null>(null);
  const motion = useRef<Motion>({ seam: { x: 0.5, v: 0 }, rise: { x: 1, v: 0 }, fall: { x: 1, v: 0 }, moving: false, settling: false, awake: 1 });
  const playing = useRef<{ moments: Moment[]; animations: Animation[] } | null>(null);
  /** An answer given while the pair was still arriving. */
  const waiting = useRef<{ side: Side; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef({ duels, leaning, onPick });

  const will = (): Will => ({ winner: latest.current.duels.last?.winner ?? null, leaning: latest.current.leaning, hurried: waiting.current !== null });

  /** Where the movement is now. */
  const now = useCallback((): Motion => {
    if (!playing.current) return motion.current;
    const { moments, animations } = playing.current;
    const time = Number(animations[0]!.currentTime ?? 0) / 1000;
    const past = moments.findLast((moment) => moment.at <= time)!;
    return past === moments.at(-1) ? past : advance(past, will(), time - past.at);
  }, []);

  /** The covers on the page, and how each looks at a moment: null when it is out of sight. */
  const covers = useCallback(() => {
    const root = stage.current!;
    const { width, height } = (space.current ??= { width: root.clientWidth, height: root.clientHeight });
    const { pair, last } = latest.current.duels;
    const songs: Partial<Record<Role, number>> = { left: pair[0], right: pair[1], "old-left": last?.pair[0], "old-right": last?.pair[1] };
    return [...root.querySelectorAll<HTMLElement>("[data-cover]")].map((outer) => {
      const inner = outer.firstElementChild as HTMLElement;
      const still = inner.firstElementChild as HTMLElement;
      const role = outer.dataset.cover as Role;
      return {
        role,
        size: `${drawn(width, height)}px`,
        nodes: {
          outer,
          inner,
          still,
          picture: still.querySelector("img")!,
          shade: still.querySelector<HTMLElement>("[data-shade]")!,
          words: still.querySelector<HTMLElement>("[data-words]")!,
        },
        look: (spots: ReturnType<typeof spotsOf>) => {
          const spot = spots[role];
          return spot ? lookOf(spot, SONGS[songs[role]!]!.framing ?? {}, width, height) : null;
        },
      };
    });
  }, []);

  /** Writes where the movement ends: what shows once it has been played. */
  const draw = useCallback(() => {
    if (!stage.current) return;
    const spots = spotsOf(motion.current, will().winner);
    for (const { role, size, nodes, look } of covers()) {
      nodes.picture.style.width = nodes.picture.style.height = size;
      nodes.outer.style.zIndex = role.startsWith("old") ? "1" : "0";
      const end = look(spots);
      // Out of sight, but drawn.
      if (!end) nodes.outer.style.transform = "translateX(100%)";
      else for (const part of PARTS) Object.assign(nodes[part].style, end[part]);
    }
  }, [covers]);

  /** Computes the movement from a moment on, and starts it. */
  const play = useCallback(
    (start: Motion) => {
      const before = playing.current?.animations ?? [];
      const moments: Moment[] = [{ ...start, at: 0 }];
      for (let at = 0, still = false; !still && at < 4; ) {
        // Each frame while it is fast, then fewer and fewer.
        const seconds = at < 0.5 ? 1 / 60 : at < 0.9 ? 1 / 30 : 1 / 15;
        const next = advance(moments.at(-1)!, will(), seconds);
        still = next.still;
        moments.push({ ...next, at: (at += seconds) });
      }
      motion.current = moments.at(-1)!;
      draw();

      const { winner } = will();
      const end = moments.at(-1)!.at;
      const animations: Animation[] = [];
      // The moment the pair lands still counts as moving, so that the covers it replaces go all the way out.
      const spots = moments.map((moment, i) => spotsOf({ ...moment, moving: moment.moving || Boolean(moments[i - 1]?.moving) }, winner));
      for (const { nodes, look } of covers()) {
        const looks = spots.map(look);
        if (!looks[0] || !("animate" in nodes.outer)) continue;
        // A cover that has left stays where it went out.
        for (let i = 1; i < looks.length; i++) looks[i] ??= looks[i - 1]!;
        for (const part of PARTS)
          for (const property of ["transform", "opacity"] as const) {
            const values = looks.map((at) => at![part][property]!);
            if (values[0] === undefined) continue;
            if (values.every((value) => value === values[0])) {
              nodes[part].style[property] = values[0];
              continue;
            }
            animations.push(nodes[part].animate({ [property]: values, offset: moments.map(({ at }) => at / end) }, end * 1000));
          }
      }
      playing.current = animations.length ? { moments, animations } : null;
      for (const animation of before) animation.cancel();

      // The waiting answer goes as soon as the pair is there.
      const answer = waiting.current;
      if (!answer) return;
      clearTimeout(answer.timer);
      const landed = moments.find((moment) => !moment.moving)!.at;
      answer.timer = setTimeout(() => {
        waiting.current = null;
        latest.current.onPick(answer.side);
      }, landed * 1000);
    },
    [covers, draw],
  );

  const { last } = duels;
  const seen = useRef(last);
  useLayoutEffect(() => {
    let m = now();
    latest.current = { duels, leaning, onPick };
    const answered = last !== seen.current;
    seen.current = last;
    if (reducedMotion()) {
      motion.current = { ...motion.current, seam: { x: 0.5 + direction(leaning) * LEAN, v: 0 } };
      draw();
      // Nothing moves, but the answer is seen.
      if (answered) stage.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], 250);
      return;
    }
    if (answered)
      m = { moving: true, settling: true, awake: 0, rise: { x: 0, v: 0 }, fall: { x: 0, v: 0 }, seam: { x: m.seam.x, v: direction(last!.winner) * PUSH } };
    else if (!m.moving && leaning !== null && leaning !== last?.winner) m = { ...m, settling: false };
    play(m);
    // `onPick` and the rest of `duels` change with `last`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, leaning]);

  useEffect(() => {
    const observer =
      "ResizeObserver" in window
        ? new ResizeObserver(([entry]) => {
            const { width, height } = entry!.contentRect;
            if (width === space.current?.width && height === space.current.height) return;
            space.current = { width, height };
            play(now());
          })
        : null;
    if (stage.current) observer?.observe(stage.current);
    return () => {
      observer?.disconnect();
      clearTimeout(waiting.current?.timer);
      for (const animation of playing.current?.animations ?? []) animation.cancel();
    };
  }, [now, play]);

  // Covers that have just been added.
  useLayoutEffect(draw);

  return {
    stage,
    /** While a pair arrives, an answer waits for it, and hurries it. */
    pick: (side: Side) => {
      // Already hurried: only the answer changes.
      if (waiting.current) return void (waiting.current.side = side);
      const m = now();
      if (!m.moving) return onPick(side);
      waiting.current = { side };
      play(m);
    },
  };
}
