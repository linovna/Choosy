import type { Daily } from "@choosy/shared/api";
import { isReached } from "@choosy/shared/daily";
import { Icon } from "@/design/icon";
import { Ring } from "@/design/progress";
import { Words } from "@/design/words";

/** How far today is, around what the days make: their number, once there is one. */
export function DailyRing({ daily, size }: { daily: Daily; size: number }) {
  const done = Math.min(1, daily.duels / daily.goal);
  return (
    <Ring record={undefined} done={done} size={size} thickness={size > 60 ? 9 : 4}>
      {daily.streak > 0 ? (
        <Words kind={size > 60 ? "title" : "strong"} maxFontSizeMultiplier={1}>
          {daily.streak}
        </Words>
      ) : (
        <Icon name={isReached(daily) ? "check" : "duel"} size={size * 0.44} />
      )}
    </Ring>
  );
}
