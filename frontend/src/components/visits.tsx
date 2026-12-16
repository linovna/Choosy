import { useEffect, useRef, useState } from "react";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import { cn } from "@/lib/cn";
import type { Gaze, Mood } from "@/lib/mascot";
import type { Milestone } from "@/lib/milestones";
import { addPerch, noteVisit, reducedMotion } from "@/lib/surprises";

type Visitor = {
  /** Where the eyes come up, then where they walk to, in % of the width of what hides them. */
  at: number;
  to?: number;
  /** Seconds after the others. */
  late?: number;
  /** Where they look when they come up. */
  gaze: Gaze;
  mood: Mood;
};

/** A little more company each time. */
const VISITORS: Record<Milestone, Visitor[]> = {
  0.25: [{ at: 22, gaze: [0.9, 0.1], mood: "around" }],
  // Half-way: from one cover to the other.
  0.5: [{ at: 34, to: 66, gaze: [0.9, 0.2], mood: "beat" }],
  0.75: [
    { at: 36, gaze: [0.95, 0.05], mood: "wink" },
    { at: 64, late: 0.35, gaze: [-0.95, 0.05], mood: "wink" },
  ],
  1: [
    { at: 12, late: 0.3, gaze: [0.9, 0], mood: "delight" },
    { at: 35, gaze: [0.9, 0], mood: "delight" },
    { at: 65, late: 0.15, gaze: [-0.9, 0], mood: "delight" },
    { at: 88, late: 0.45, gaze: [-0.9, 0], mood: "delight" },
  ],
};

const between = (min: number, max: number) => min + Math.random() * (max - min);
/** Over one of two covers side by side, never over the space between them. */
const overCover = () => (Math.random() < 0.5 ? between(15, 34) : between(66, 85));
const LEFT: Gaze = [-0.9, 0.1];
const RIGHT: Gaze = [0.9, 0.1];

/** Who comes for no reason, drawn each time. No mood here may pass for an opinion: no `judge`, no `roll`. */
const SURPRISES: (() => Visitor[])[] = [
  () => [{ at: overCover(), gaze: RIGHT, mood: "around" }],
  () => [{ at: overCover(), gaze: LEFT, mood: "wink" }],
  () => [{ at: overCover(), gaze: LEFT, mood: "cross" }],
  // Seen! They jump.
  () => [{ at: overCover(), gaze: [0, 0.2], mood: "startle" }],
  () => [{ at: 25, to: 75, gaze: RIGHT, mood: "beat" }],
  () => [{ at: 75, to: 25, gaze: LEFT, mood: "beat" }],
];

/** Seconds: the eyes peep, come up, stay, and go. */
const VISIT = 4.2;
const UP_AT = 0.32;
/** The new covers settle first. */
const AFTER_COVERS = 0.5;

// Cut at the edge they come from, not slid under it: covers fade from one duel to the next.
const PERCH = "pointer-events-none absolute inset-x-0 bottom-full h-8 [clip-path:inset(-3rem_-1rem_0)] sm:h-11";

type Leaving = {
  /** The duel is answered: the covers they hide behind are about to go. */
  leaving?: boolean;
};

/** Tiny eyes that come out from behind the covers when a duel passes a milestone. Nothing with "reduce motion". */
export function MilestoneEyes({ milestone, ...leaving }: { milestone: Milestone | null } & Leaving) {
  useEffect(() => {
    if (milestone) noteVisit();
  }, [milestone]);
  if (!milestone || reducedMotion()) return null;
  return (
    <div key={milestone} data-milestone={milestone} className={PERCH} aria-hidden>
      {VISITORS[milestone].map((visitor) => (
        <Eyes key={visitor.at} {...visitor} late={AFTER_COVERS + (visitor.late ?? 0)} {...leaving} />
      ))}
    </div>
  );
}

/**
 * A place where the eyes may turn up by surprise: the top edge of the nearest positioned parent, which needs
 * some room above it. Empty nearly always; `lib/surprises.ts` says when they come.
 */
export function Perch({ className, ...leaving }: { className?: string } & Leaving) {
  const place = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<{ id: number; visitors: Visitor[] } | null>(null);

  useEffect(
    () =>
      addPerch({
        element: place.current!,
        come: () =>
          setVisit((last) => ({ id: (last?.id ?? 0) + 1, visitors: SURPRISES[Math.floor(Math.random() * SURPRISES.length)]!() })),
      }),
    [],
  );

  return (
    <div ref={place} data-perch className={cn(PERCH, className)} aria-hidden>
      {visit?.visitors.map((visitor) => (
        <Eyes key={`${visit.id}-${visitor.at}`} {...visitor} {...leaving} />
      ))}
    </div>
  );
}

const BACK_OUT = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const y = (percent: number) => `translateY(${percent}%)`;
const HIDDEN = y(110);
/** Both pupils already show. */
const PEEP = y(30);
/** 8% is the empty margin of the symbol: the eyes stand on the edge. */
const UP = y(8);

/** Milliseconds: down before the covers go, then up behind the new ones once they have settled. */
const DIVE = 400;
const SETTLE = 550;
const SECOND_VISIT = 2800;

/** When a walk changes cover, as a share of the visit. */
const CROSS_AT = 0.61;

function Eyes({ at, to = at, late = 0, gaze, mood, leaving = false }: Visitor & Leaving) {
  const body = useRef<HTMLDivElement>(null);
  const eyes = useRef<MascotHandle>(null);
  const [gone, setGone] = useState(false);
  /** Where they are now, in %. */
  const [place, setPlace] = useState(at);
  const stop = useRef<() => void>(() => {});
  const moves = useRef<"first" | "dived" | "second">("first");

  // Without the animation library, which only the duel page loads.
  useEffect(() => {
    const rise = body.current?.animate?.(
      [
        { transform: HIDDEN, offset: 0, easing: BACK_OUT },
        { transform: PEEP, offset: 0.07 },
        { transform: PEEP, offset: 0.25, easing: BACK_OUT },
        { transform: UP, offset: UP_AT },
        // To the other cover: down behind this one and up behind that one, never over the empty space between them.
        ...(to === at
          ? []
          : [
              { transform: UP, offset: CROSS_AT - 0.07, easing: "ease-in" },
              { transform: HIDDEN, offset: CROSS_AT - 0.01 },
              { transform: HIDDEN, offset: CROSS_AT + 0.01, easing: BACK_OUT },
              { transform: UP, offset: CROSS_AT + 0.09 },
            ]),
        { transform: UP, offset: 0.92, easing: "ease-in" },
        { transform: HIDDEN, offset: 1 },
      ],
      { delay: late * 1000, duration: VISIT * 1000, fill: "both" },
    );
    if (rise) rise.onfinish = () => setGone(true);
    eyes.current?.hold(gaze);
    const timers = [
      setTimeout(() => eyes.current?.play(mood), (late + VISIT * UP_AT) * 1000),
      setTimeout(() => setPlace(to), (late + VISIT * CROSS_AT) * 1000),
    ];
    stop.current = () => {
      timers.forEach(clearTimeout);
      rise?.cancel();
    };
    return () => stop.current();
  }, [at, to, late, gaze, mood]);

  // The covers go: the eyes dive with them, and come back once, behind the other cover of the next pair.
  useEffect(() => {
    const node = body.current;
    if (!node?.animate) return;

    if (leaving) {
      const again = moves.current !== "first";
      moves.current = "dived";
      const from = getComputedStyle(node).transform;
      const showing = node.getBoundingClientRect().top < node.parentElement!.getBoundingClientRect().bottom;
      node.style.transform = HIDDEN;
      stop.current();
      if (!showing) {
        if (again) setGone(true);
        return;
      }
      eyes.current?.hold(null, true);
      void eyes.current?.play("startle");
      const dive = node.animate(
        [{ transform: from, easing: "ease-out" }, { transform: y(-6), offset: 0.32, easing: "ease-in" }, { transform: HIDDEN }],
        { duration: DIVE, fill: "forwards" },
      );
      if (again) dive.onfinish = () => setGone(true);
      return;
    }

    if (moves.current !== "dived") return;
    moves.current = "second";
    let again: Animation | undefined;
    const timers = [
      setTimeout(() => {
        setPlace((last) => {
          const next = 100 - last;
          eyes.current?.hold(next > 50 ? LEFT : RIGHT, true);
          return next;
        });
        again = node.animate(
          [
            { transform: HIDDEN, easing: BACK_OUT },
            { transform: PEEP, offset: 0.12 },
            { transform: PEEP, offset: 0.3, easing: BACK_OUT },
            { transform: UP, offset: 0.42 },
            { transform: UP, offset: 0.9, easing: "ease-in" },
            { transform: HIDDEN },
          ],
          { duration: SECOND_VISIT },
        );
        again.onfinish = () => setGone(true);
      }, SETTLE),
      setTimeout(() => void eyes.current?.play("wink"), SETTLE + SECOND_VISIT * 0.45),
    ];
    stop.current = () => {
      timers.forEach(clearTimeout);
      again?.cancel();
    };
    // The next answer stops it, from where the eyes are then.
  }, [leaving]);

  if (gone) return null;
  return (
    <div
      // In a duel, the cover under the pointer grows by 2%: the eyes go up with its edge.
      className={cn(
        "absolute inset-0 transition-[margin] duration-300 ease-out-soft",
        place < 50 ? "pointer-fine:group-has-[[data-cover=A]:hover]/covers:mb-[0.5%]" : "pointer-fine:group-has-[[data-cover=B]:hover]/covers:mb-[0.5%]",
      )}
    >
      <div ref={body} className="absolute bottom-0 h-full -translate-x-1/2" style={{ left: `${place}%`, transform: HIDDEN }}>
        <MascotSymbol ref={eyes} className="block h-full" />
      </div>
    </div>
  );
}
