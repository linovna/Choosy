import { isReached, ownDay, sayStreak, withDuels } from "@choosy/shared/daily";
import { DAILY, dailyQuery } from "@choosy/shared/queries";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { t } from "@choosy/shared/i18n";
import { say } from "@/design/message";
import { outbox } from "@/device/outbox";

/**
 * The goal moves as soon as an answer is saved, without asking the server each time. Reached during the duels, it is said once, in passing: they go on.
 * Not on the very first day, when the goal was never told yet.
 */
export function useDailyCount() {
  const client = useQueryClient();
  useEffect(
    () =>
      outbox.subscribe({
        saved: (_key, _result, { result, day = ownDay() }) => {
          if (result === "S") return;
          const { queryKey } = dailyQuery(day);
          const before = client.getQueryData(queryKey);
          if (!before) return;
          const now = withDuels(before, 1);
          client.setQueryData(queryKey, now);
          if (day === ownDay() && isReached(now) && !isReached(before) && before.longest > 0) say(t("Done for today: {streak}", { streak: sayStreak(now) }));
        },
        undone: () => void client.invalidateQueries({ queryKey: DAILY }),
      }),
    [client],
  );
}
