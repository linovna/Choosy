import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";
import type { Gaze, Mood } from "@/lib/mascot";
import type { Milestone } from "@/lib/milestones";

type Visitor = {
  /** Where the eyes come up, then where they walk to, in % of the width of the pair. */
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

/** Seconds: the new covers settle first, then the eyes peep, come up, stay, and go. */
const DELAY = 0.5;
const VISIT = 4.2;
const UP_AT = 0.32;

/** Tiny eyes that come out from behind the covers when a duel passes a milestone. Nothing with "reduce motion". */
export function MilestoneEyes({ milestone }: { milestone: Milestone | null }) {
  const reduced = useReducedMotion();
  if (!milestone || reduced) return null;
  return (
    // Cut at the top edge of the covers, not slid under them: they fade from one duel to the next.
    <div
      key={milestone}
      data-milestone={milestone}
      className="pointer-events-none absolute inset-x-0 bottom-full h-5 [clip-path:inset(-3rem_-1rem_0)] sm:h-7"
      aria-hidden
    >
      {VISITORS[milestone].map((visitor) => (
        <Eyes key={visitor.at} {...visitor} />
      ))}
    </div>
  );
}

function Eyes({ at, to = at, late = 0, gaze, mood }: Visitor) {
  const eyes = useRef<MascotHandle>(null);
  const [gone, setGone] = useState(false);
  const delay = DELAY + late;

  useEffect(() => {
    eyes.current?.hold(gaze);
    const timer = setTimeout(() => eyes.current?.play(mood), (delay + VISIT * UP_AT) * 1000);
    return () => clearTimeout(timer);
  }, [gaze, mood, delay]);

  if (gone) return null;
  return (
    <motion.div
      className="absolute bottom-0 -translate-x-1/2"
      initial={{ y: "110%", left: `${at}%` }}
      animate={{
        // 8% is the empty margin of the symbol: the eyes stand on the edge.
        y: ["110%", "50%", "50%", "8%", "8%", "110%"],
        left: [`${at}%`, `${at}%`, `${to}%`, `${to}%`],
      }}
      transition={{
        y: { delay, duration: VISIT, times: [0, 0.07, 0.25, UP_AT, 0.92, 1], ease: ["backOut", "linear", "backOut", "linear", "easeIn"] },
        left: { delay, duration: VISIT, times: [0, UP_AT, 0.85, 1], ease: ["linear", "easeInOut", "linear"] },
      }}
      onAnimationComplete={() => setGone(true)}
    >
      <MascotSymbol ref={eyes} className="block h-5 sm:h-7" />
    </motion.div>
  );
}
