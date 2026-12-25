import type { QueryClient } from "@tanstack/react-query";
import { api, type FinalMatchup } from "@choosy/shared/api";
import { finalQuery } from "@choosy/shared/queries";
import type { Duel, DuelSource } from "@choosy/shared/use-duel";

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
