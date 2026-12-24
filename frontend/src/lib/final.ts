import type { QueryClient } from "@tanstack/react-query";
import { api, type Final, type FinalMatchup } from "@choosy/shared/api";
import { finalQuery } from "@choosy/shared/queries";
import type { Duel, DuelSource } from "@choosy/shared/use-duel";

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

/**
 * The duels of the final. Once it is over, the first one waits behind the result; someone who goes on is not stopped
 * again, unless they undo something.
 */
export function finalDuels(): DuelSource {
  let wasOver = false;
  /** Before the last answer, which another one may replace. */
  let wasOverBefore = false;
  const toDuel = ({ is_over, ...pair }: FinalMatchup): Duel => {
    const isPause = is_over && !wasOver;
    wasOver = is_over;
    return { ...pair, isPause };
  };
  /** The order of the finalists is read again by the page that shows it, not at each answer. */
  const leaveForLater = (client: QueryClient) => client.invalidateQueries({ queryKey: finalQuery.queryKey, refetchType: "none" });
  return {
    queryKey: ["final-duel"],
    next: async () => toDuel(await api.nextFinalDuel()),
    async answer(client, { track_a_id, track_b_id, result, replaces }) {
      const { progress, next, ...change } = await api.submitFinalResult({ track_a_id, track_b_id, result, replaces });
      if (replaces) wasOver = wasOverBefore;
      wasOverBefore = wasOver;
      client.setQueryData(finalQuery.queryKey, (final) => final && { ...final, progress });
      void (progress < 1 ? leaveForLater(client) : client.invalidateQueries({ queryKey: finalQuery.queryKey }));
      void client.invalidateQueries({ queryKey: ["profile"] });
      return { change, next: next && toDuel(next) };
    },
    async undo(client, comparisonId) {
      await api.undoFinalResult(comparisonId);
      wasOver = false;
      for (const queryKey of [finalQuery.queryKey, ["profile"]]) void client.invalidateQueries({ queryKey });
    },
  };
}
