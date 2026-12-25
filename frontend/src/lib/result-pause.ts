/**
 * The pace of the duels. Alone here: the tests change it.
 *
 * How long the choice stays on screen, at least: time to see it, and to say it twice for "much better". The next pair loads
 * meanwhile, and does not wait any longer.
 */
export const RESULT_MS = 300;
/** Longer when nothing is played next: there, "much better" cannot be said afterwards. */
export const LAST_RESULT_MS = 1000;
/** A click meant for the duel before, just too late, must not answer the new one. */
export const LATE_CLICK_MS = 300;
