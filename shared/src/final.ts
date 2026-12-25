import type { Final } from "./api";

/** How many favourites a profile shows. */
export const FAVOURITES = 5;

/** Whether there is something to play for: a first final, or newcomers. */
export const isWaiting = (final: Final) => final.rankings_needed === 0 && !final.is_over;

/** Those that came since the last final. */
export const challengersOf = (final: Final) => (final.is_decided ? final.finalists.filter((f) => !f.is_settled) : []);

/** The words of the button that leads to it. */
export function invitationTo(final: Final): string {
  if (final.is_decided) return "Meet the challengers";
  return final.progress > 0 ? "Finish your final" : "Play your final";
}
