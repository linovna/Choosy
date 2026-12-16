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
const LEFT: Gaze = [-0.9, 0.1];
const RIGHT: Gaze = [0.9, 0.1];

/** Who comes for no reason, drawn each time. No mood here may pass for an opinion: no `judge`, no `roll`. */
const SURPRISES: (() => Visitor[])[] = [
  () => [{ at: between(25, 75), gaze: RIGHT, mood: "around" }],
  () => [{ at: between(25, 75), gaze: LEFT, mood: "wink" }],
  () => [{ at: between(25, 75), gaze: LEFT, mood: "cross" }],
  // Seen! They jump.
  () => [{ at: between(25, 75), gaze: [0, 0.2], mood: "startle" }],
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

/** Tiny eyes that come out from behind the covers when a duel passes a milestone. Nothing with "reduce motion". */
export function MilestoneEyes({ milestone }: { milestone: Milestone | null }) {
  useEffect(() => {
    if (milestone) noteVisit();
  }, [milestone]);
  if (!milestone || reducedMotion()) return null;
  return (
    <div key={milestone} data-milestone={milestone} className={PERCH} aria-hidden>
      {VISITORS[milestone].map((visitor) => (
        <Eyes key={visitor.at} {...visitor} late={AFTER_COVERS + (visitor.late ?? 0)} />
      ))}
    </div>
  );
}

/**
 * A place where the eyes may turn up by surprise: the top edge of the nearest positioned parent, which needs
 * some room above it. Empty nearly always; `lib/surprises.ts` says when they come.
 */
export function Perch({ className }: { className?: string }) {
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
        <Eyes key={`${visit.id}-${visitor.at}`} {...visitor} />
      ))}
    </div>
  );
}

const BACK_OUT = "cubic-bezier(0.34, 1.56, 0.64, 1)";

function Eyes({ at, to = at, late = 0, gaze, mood }: Visitor) {
  const body = useRef<HTMLDivElement>(null);
  const eyes = useRef<MascotHandle>(null);
  const [gone, setGone] = useState(false);

  // Without the animation library, which only the duel page loads.
  useEffect(() => {
    const timing = { delay: late * 1000, duration: VISIT * 1000, fill: "both" } as const;
    const y = (percent: number) => `translateY(${percent}%)`;
    const rise = body.current?.animate?.(
      [
        { transform: y(110), offset: 0, easing: BACK_OUT },
        { transform: y(50), offset: 0.07 },
        { transform: y(50), offset: 0.25, easing: BACK_OUT },
        // 8% is the empty margin of the symbol: the eyes stand on the edge.
        { transform: y(8), offset: UP_AT },
        { transform: y(8), offset: 0.92, easing: "ease-in" },
        { transform: y(110), offset: 1 },
      ],
      timing,
    );
    const walk = body.current?.animate?.(
      [
        { left: `${at}%`, offset: 0 },
        { left: `${at}%`, offset: UP_AT, easing: "ease-in-out" },
        { left: `${to}%`, offset: 0.85 },
        { left: `${to}%`, offset: 1 },
      ],
      timing,
    );
    if (rise) rise.onfinish = () => setGone(true);
    eyes.current?.hold(gaze);
    const timer = setTimeout(() => eyes.current?.play(mood), (late + VISIT * UP_AT) * 1000);
    return () => {
      clearTimeout(timer);
      rise?.cancel();
      walk?.cancel();
    };
  }, [at, to, late, gaze, mood]);

  if (gone) return null;
  return (
    <div ref={body} className="absolute bottom-0 h-full -translate-x-1/2" style={{ left: `${at}%`, transform: "translateY(110%)" }}>
      <MascotSymbol ref={eyes} className="block h-full" />
    </div>
  );
}
