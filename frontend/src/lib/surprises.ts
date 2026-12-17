/**
 * When the eyes turn up for no reason. A surprise that comes often is a habit, so luck decides, and two
 * visits never follow each other closely. Who comes, and how, is in `components/visits.tsx`.
 */
import { reducedMotion } from "@/lib/motion";

/** One pair out of 40: about once while an album finds its order. */
export const DUEL_CHANCE = 1 / 40;
/** One page opened out of 15. */
export const PAGE_CHANCE = 1 / 15;
/** The least time between two visits, whatever the page, in ms. */
export const QUIET = 3 * 60_000;

/** A place the eyes can come up from: above its bottom edge. */
export type Perch = { element: Element; come: () => void };

const perches = new Set<Perch>();

/** When the eyes last came: kept in the browser, since the page may have been loaded again, or be open twice. */
const LAST_VISIT = "choosy_last_visit";
const sinceLastVisit = () => Date.now() - Number(localStorage.getItem(LAST_VISIT));

export function addPerch(perch: Perch) {
  perches.add(perch);
  return () => void perches.delete(perch);
}

/** Draws once; if luck wants it, the eyes come after a delay, in ms, unless what is returned is called before. */
export function maybeSurprise(chance: number, delay: number): () => void {
  if (Math.random() >= chance) return () => {};
  const timer = setTimeout(surprise, delay);
  return () => clearTimeout(timer);
}

function surprise() {
  if (sinceLastVisit() < QUIET || document.hidden || reducedMotion()) return;
  // Not while a dialog or a menu is open: they would come behind it.
  if (document.querySelector("[role='dialog'], [role='alertdialog'], [role='menu']")) return;
  const visible = [...perches].filter(({ element }) => isInView(element));
  const perch = visible[Math.floor(Math.random() * visible.length)];
  if (!perch) return;
  localStorage.setItem(LAST_VISIT, String(Date.now()));
  perch.come();
}

/** Below the header that small screens keep at the top, with a bit of what the eyes hide behind. */
function isInView(element: Element) {
  const { top, bottom, width } = element.getBoundingClientRect();
  const header = window.matchMedia("(min-width: 64rem)").matches ? 0 : 64;
  return width > 0 && top >= header && bottom <= window.innerHeight - 40;
}
