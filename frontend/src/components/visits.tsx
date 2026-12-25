import { useEffect, useRef, useState } from "react";
import type { MascotHandle } from "@/components/mascot";
import { PeepingEyes } from "@/components/peeping-eyes";
import { cn } from "@/lib/cn";
import type { Mood } from "@choosy/shared/mascot";
import { between } from "@/lib/motion";
import { addPerch } from "@/lib/surprises";

type Visitor = {
  /** Where the eyes come up, in % of the room they have over what hides them. */
  at: number;
  mood: Mood;
};

/** What they do once up. Nothing that may pass for an opinion: no `judge`, no `roll`. */
const MOODS: Mood[] = ["around", "wink", "cross"];

/** Drawn each time. Over one of two covers side by side, never over the space between them. */
const someone = (): Visitor => ({
  at: Math.random() < 0.5 ? between(15, 34) : between(66, 85),
  mood: MOODS[Math.floor(Math.random() * MOODS.length)]!,
});

/** Milliseconds: the eyes are up, do their number, and go. */
const UP_AT = 50;
const MOOD_AT = 900;
const DOWN_AT = 4000;

type Leaving = {
  /** The duel is answered: the covers they hide behind are about to go. */
  leaving?: boolean;
};

/**
 * A place where the eyes may turn up by surprise: the top edge of the nearest positioned parent, which needs
 * some room above it. Empty nearly always; `lib/surprises.ts` says when they come.
 */
export function Perch({ leaving = false }: Leaving) {
  const place = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<{ id: number; visitor: Visitor } | null>(null);

  useEffect(
    () => addPerch({ element: place.current!, come: () => setVisit((last) => ({ id: (last?.id ?? 0) + 1, visitor: someone() })) }),
    [],
  );

  return (
    // Cut at the edge they come from, not slid under it: covers fade from one duel to the next.
    <div ref={place} data-perch className="pointer-events-none absolute inset-x-0 bottom-full h-8 overflow-hidden sm:h-11" aria-hidden>
      {visit && <Eyes key={visit.id} {...visit.visitor} leaving={leaving} onGone={() => setVisit(null)} />}
    </div>
  );
}

function Eyes({ at, mood, leaving, onGone }: Visitor & Required<Leaving> & { onGone: () => void }) {
  const eyes = useRef<MascotHandle>(null);
  const [isUp, setIsUp] = useState(false);
  // They go with the covers, and do not come back over the next ones.
  const [isOver, setIsOver] = useState(false);
  if (leaving && !isOver) setIsOver(true);

  useEffect(() => {
    const timers = [
      setTimeout(() => setIsUp(true), UP_AT),
      setTimeout(() => void eyes.current?.play(mood), MOOD_AT),
      setTimeout(() => setIsOver(true), DOWN_AT),
    ];
    return () => timers.forEach(clearTimeout);
  }, [mood]);

  return (
    <div
      // In a duel, the cover under the pointer grows by 2%: the eyes go up with its edge.
      className={cn(
        // Half of their width is kept free on each side: near an edge, they would be cut.
        "absolute inset-x-7 inset-y-0 transition-[margin] duration-300 ease-out-soft sm:inset-x-10",
        at < 50 ? "pointer-fine:group-has-[[data-cover=A]:hover]/covers:mb-[0.5%]" : "pointer-fine:group-has-[[data-cover=B]:hover]/covers:mb-[0.5%]",
      )}
    >
      <PeepingEyes ref={eyes} at={at} isUp={isUp && !isOver} onHidden={onGone} className="h-8 sm:h-11" />
    </div>
  );
}
