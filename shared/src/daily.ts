import type { Daily } from "./api";
import { tn } from "./format";
import { t } from "./i18n";

/** The day on the clock of this device, "2026-12-31": the goal of the day follows it wherever one goes. */
export const ownDay = (now = new Date()) => {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

export const isReached = ({ duels, goal }: Pick<Daily, "duels" | "goal">) => duels >= goal;

/** One more answer, or one taken back, before the server is asked again. */
export function withDuels(daily: Daily, more: number): Daily {
  const duels = Math.max(0, daily.duels + more);
  const change = Number(duels >= daily.goal) - Number(isReached(daily));
  const streak = daily.streak + change;
  return {
    ...daily,
    duels,
    streak,
    longest: Math.max(daily.longest, streak),
    week: daily.week.map((day) => (day.day === daily.day ? { ...day, is_reached: duels >= daily.goal } : day)),
  };
}

/** Where today is. */
export const sayToday = (daily: Daily) => (isReached(daily) ? t("Done for today") : t("{n} of {goal} duels today", { n: daily.duels, goal: daily.goal }));

/** What the days make together. A streak that ended is not told: only that one starts. */
export function sayStreak({ streak }: Pick<Daily, "streak">): string {
  return streak === 0 ? t("A streak starts today") : tn(streak, "{n} day in a row", "{n} days in a row");
}
