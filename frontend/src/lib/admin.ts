import { useSearchParams } from "react-router";
import type { AdminDays } from "@choosy/shared/api";

export const PERIODS: AdminDays[] = [7, 30, 90];
export const periodName = (days: AdminDays) => `Last ${days} days`;

/** The period of the admin pages, in their address: it stays from one tab to the next. */
export function usePeriod(): [AdminDays, (days: AdminDays) => void] {
  const [params, setParams] = useSearchParams();
  const days = PERIODS.find((n) => String(n) === params.get("days")) ?? 30;
  return [days, (n) => setParams({ days: String(n) }, { replace: true, preventScrollReset: true })];
}

/** Round figures from 0 up to at least `max`: 37 → 0, 10, 20, 30, 40. Whole ones, as they count people. */
export function scaleOf(max: number): number[] {
  const rough = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? 1);
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}

/** A few of these days, the last one among them. */
export function daysNamed(count: number): number[] {
  const every = count <= 7 ? 1 : count <= 30 ? 7 : 21;
  return Array.from({ length: Math.ceil(count / every) }, (_, i) => count - 1 - i * every).toReversed();
}
