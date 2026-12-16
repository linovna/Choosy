import { useState } from "react";

/** Shares of the ranking that the eyes come to see. */
export const MILESTONES = [1, 0.75, 0.5, 0.25] as const;
export type Milestone = (typeof MILESTONES)[number];

/** The highest milestone passed on the way from one progress to the next. */
export const milestonePassed = (before: number, after: number) => MILESTONES.find((m) => before < m && m <= after) ?? null;

/**
 * The last milestone passed by a duel of this visit, once the result has left the screen. Progress made before,
 * or elsewhere, counts for nothing, and a duel undone then played again does not bring the same one back.
 * `away`: the pair left the screen for the end of a dose, where the mascot is already the show. Any visit is over.
 */
export function useMilestone(progress: number | undefined, { answered, settled, away }: { answered: boolean; settled: boolean; away: boolean }) {
  const [furthest, setFurthest] = useState(progress);
  const [passed, setPassed] = useState<Milestone | null>(null);
  const [shown, setShown] = useState<Milestone | null>(null);

  if (progress !== undefined && (furthest === undefined || progress > furthest)) {
    setFurthest(progress);
    const milestone = furthest === undefined || !answered ? null : milestonePassed(furthest, progress);
    if (milestone) setPassed(milestone);
  }
  if (away) {
    if (passed) setPassed(null);
    if (shown) setShown(null);
  } else if (settled && passed !== shown) setShown(passed);
  return shown;
}
