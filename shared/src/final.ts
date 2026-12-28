import type { Final } from "./api";
import { tn } from "./format";
import { t } from "./i18n";

/** How many favourites a profile shows. */
export const FAVOURITES = 5;

/** Whether there is something to play for: a first final, or newcomers. */
export const isWaiting = (final: Final) => final.rankings_needed === 0 && !final.is_over;

/** Those that came since the last final. */
export const challengersOf = (final: Final) => (final.is_decided ? final.finalists.filter((f) => !f.is_settled) : []);

/** The words of the button that leads to it. */
export function invitationTo(final: Final): string {
  if (final.is_decided) return t("Meet the challengers");
  return final.progress > 0 ? t("Finish your final") : t("Play your final");
}

export const titleOf = (final: Final) => (challengersOf(final).length > 0 ? t("New challengers") : t("The final"));

/** What is at stake, in one sentence. */
export function describe(final: Final): string {
  const newcomers = challengersOf(final).length;
  if (newcomers > 0) return tn(newcomers, "A song wants a place among your favourites.", "{n} songs want a place among your favourites.");
  return t("{n} songs stand out in your rankings. Which ones are your favourites?", { n: final.finalists.length });
}

/** Those who play in it: only the newcomers, when there are some. */
export function playersOf(final: Final) {
  const newcomers = challengersOf(final);
  return newcomers.length > 0 ? newcomers : final.finalists;
}

/** What opens it, after "Rank". */
export const toOpen = ({ rankings_needed: needed }: Final) => tn(needed, "one more album", "{n} more albums");
